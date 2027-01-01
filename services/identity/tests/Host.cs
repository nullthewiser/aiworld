using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;

// The in-memory database is shared by name within a process, so one test at a time.
[assembly: CollectionBehavior(DisableTestParallelization = true)]

namespace Aiworld.Identity.Tests;

/// <summary>The identity service in memory, and the steps a browser takes through it.</summary>
sealed class Host : WebApplicationFactory<Program>
{
    public const string Url = "http://localhost:8080";
    public const string Secret = "only-for-tests";

    public Dictionary<string, string?> Settings { get; } = new() { ["DevLogin"] = "true", ["GatewaySecret"] = Secret, ["PublicUrl"] = Url };
    public Action<IServiceCollection> Replace { get; set; } = _ => { };

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        foreach (var (key, value) in Settings) builder.UseSetting(key, value);
        builder.ConfigureTestServices(s => Replace(s));
    }

    public HttpClient Browser() => CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri(Url) });

    public static async Task<HttpClient> SignedIn(Host host, string name)
    {
        var browser = host.Browser();
        await browser.PostAsync(new Uri("/auth/login/dev", UriKind.Relative), Form(("name", name), ("returnUrl", "/")));
        return browser;
    }

    /// <summary>The authorisation code flow with PKCE, as the gateway runs it.</summary>
    public static async Task<string> AccessToken(HttpClient browser)
    {
        const string verifier = "a-verifier-that-is-long-enough-for-the-rule-0123456789";
        var challenge = WebEncoders.Base64UrlEncode(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));
        var authorize = await browser.GetAsync(new Uri(
            $"/auth/connect/authorize?client_id=gateway&response_type=code&scope=openid%20profile&redirect_uri={Uri.EscapeDataString(Url + "/signin-oidc")}&code_challenge={challenge}&code_challenge_method=S256",
            UriKind.Relative));
        var code = QueryHelpers.ParseQuery(authorize.Headers.Location!.Query)["code"].ToString();
        var reply = await Token(browser, ("grant_type", "authorization_code"), ("client_id", "gateway"), ("client_secret", Secret),
            ("code", code), ("redirect_uri", Url + "/signin-oidc"), ("code_verifier", verifier));
        return (await Json(reply)).GetProperty("access_token").GetString()!;
    }

    public static Task<HttpResponseMessage> Token(HttpClient client, params (string, string)[] fields) =>
        client.PostAsync(new Uri("/auth/connect/token", UriKind.Relative), Form(fields));

    public static FormUrlEncodedContent Form(params (string Key, string Value)[] fields) =>
        new(fields.Select(f => KeyValuePair.Create(f.Key, f.Value)));

    public static HttpRequestMessage Bearer(HttpMethod method, string path, string token, HttpContent? content = null)
    {
        var request = new HttpRequestMessage(method, new Uri(path, UriKind.Relative)) { Content = content };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return request;
    }

    public static async Task<JsonElement> Json(HttpResponseMessage reply) =>
        JsonDocument.Parse(await reply.Content.ReadAsStringAsync()).RootElement;
}
