using System.Net;
using System.Security.Cryptography;
using Aiworld.Testing;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using NakamaApi = Nakama.Protobuf.Nakama;

namespace Aiworld.Gateway.Tests;

public sealed class FrontDoorTests : IDisposable
{
    private readonly string _web = Directory.CreateTempSubdirectory("web").FullName;

    public void Dispose() => Directory.Delete(_web, true);

    private static Uri Path(string path) => new(path, UriKind.Relative);

    private static string Header(HttpResponseMessage reply, string name) =>
        reply.Headers.TryGetValues(name, out var values) ? string.Join(",", values) : "";

    [Fact]
    public async Task PagesAreGuardedAndOnlyNamedByContentFilesAreKept()
    {
        Directory.CreateDirectory(System.IO.Path.Combine(_web, "assets"));
        await File.WriteAllTextAsync(System.IO.Path.Combine(_web, "index.html"), "<p>hi</p>");
        await File.WriteAllTextAsync(System.IO.Path.Combine(_web, "assets", "app-abc.js"), "//");
        using var host = new Host();
        host.Settings["webroot"] = _web;
        var browser = host.Browser();
        var page = await browser.GetAsync(Path("/"));
        var script = await browser.GetAsync(Path("/assets/app-abc.js"));
        Assert.Equal("no-cache", page.Headers.CacheControl!.ToString());
        Assert.Contains("immutable", script.Headers.CacheControl!.ToString(), StringComparison.Ordinal);
        Assert.Equal("nosniff", Header(page, "X-Content-Type-Options"));
        Assert.Equal("DENY", Header(page, "X-Frame-Options"));
        Assert.Equal("", Header(page, "Strict-Transport-Security"));
        Assert.Equal("ok", await browser.GetStringAsync(Path("/health")));
        Assert.Equal(HttpStatusCode.BadGateway, (await browser.GetAsync(Path("/auth/health"))).StatusCode);
    }

    [Fact]
    public async Task TheAppsFilesTravelCompressedButAnswersDoNot()
    {
        await File.WriteAllTextAsync(System.IO.Path.Combine(_web, "app.js"), new string('/', 2000));
        using var host = new Host();
        host.Settings["webroot"] = _web;
        var browser = host.Browser("https://play.test");
        browser.DefaultRequestHeaders.Add("Accept-Encoding", "br, gzip");
        Assert.Equal("br", Assert.Single((await browser.GetAsync(Path("/app.js"))).Content.Headers.ContentEncoding));
        Assert.Empty((await browser.GetAsync(Path("/bff/user"))).Content.Headers.ContentEncoding);
    }

    [Fact]
    public async Task ModelsTownsAndIconsAreKeptForADay()
    {
        var web = Directory.CreateTempSubdirectory();
        string[] files = ["models/a.glb", "towns/a.json", "icon.png", "icon.svg", "other.png"];
        foreach (var file in files)
        {
            var path = System.IO.Path.Combine(web.FullName, file);
            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(path)!);
            await File.WriteAllTextAsync(path, "x");
        }
        using var host = new Host();
        host.Settings["webroot"] = web.FullName;
        var browser = host.Browser();
        foreach (var file in files)
        {
            var reply = await browser.GetAsync(Path("/" + file));
            Assert.True(reply.IsSuccessStatusCode, file + " " + reply.StatusCode);
            var kept = reply.Headers.CacheControl!.ToString();
            Assert.Equal(file != "other.png", kept.Contains("max-age=86400", StringComparison.Ordinal));
        }
        web.Delete(true);
    }

    [Theory]
    [InlineData("https://play.test", true)]
    [InlineData("http://play.test", false)]
    public async Task ProductionInsistsOnHttps(string url, bool strict)
    {
        using var host = new Host { Environment = "Production" };
        host.Settings["PublicUrl"] = "https://play.test";
        var reply = await host.Browser(url).GetAsync(Path("/health"));
        Assert.Equal(strict, Header(reply, "Strict-Transport-Security").Length > 0);
        var oidc = host.Services.GetRequiredService<IOptionsMonitor<OpenIdConnectOptions>>().Get(OpenIdConnectDefaults.AuthenticationScheme);
        Assert.True(oidc.RequireHttpsMetadata);
    }

    [Theory]
    [InlineData(60, "/api/rpc/pet_get", false)]
    [InlineData(120, "/bff/rpc/pet_get", true)]
    public async Task OneCallerCanOnlyPushSoHard(int allowed, string route, bool signedIn)
    {
        using var host = new Host();
        var browser = host.Browser();
        var cookie = signedIn ? host.Cookie("Busy", "t") : null;
        for (var i = 0; i < allowed; i++) Assert.NotEqual(HttpStatusCode.TooManyRequests, (await browser.SendAsync(Host.Request(HttpMethod.Post, route, cookie))).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await browser.SendAsync(Host.Request(HttpMethod.Post, route, cookie))).StatusCode);
    }

    [Fact]
    public async Task ScriptLimitsAreCountedPerAddress()
    {
        using var host = new Host();
        async Task<int> From(string address) => (await host.Server.SendAsync(c =>
        {
            c.Request.Method = "POST";
            c.Request.Path = "/api/rpc/pet_get";
            c.Connection.RemoteIpAddress = IPAddress.Parse(address);
        })).Response.StatusCode;
        for (var i = 0; i < 60; i++) Assert.Equal(401, await From("192.0.2.1"));
        Assert.Equal(429, await From("192.0.2.1"));
        Assert.Equal(401, await From("192.0.2.2"));
    }

    [Fact]
    public async Task InsideThePlatformEveryCallCarriesACertificate()
    {
        using var certs = new Certificates("localhost");
        using var host = new Host();
        foreach (var (key, value) in certs.Settings()) host.Settings[key] = value;
        host.Settings["Nakama:Grpc"] = "https://127.0.0.1:1";
        host.Settings["Identity:Url"] = "https://127.0.0.1:1";
        host.Replace = services => services.AddSingleton<HttpMessageHandler>(host.Identity);
        var browser = host.Browser();
        Assert.Equal(HttpStatusCode.BadGateway, (await browser.GetAsync(Path("/auth/health"))).StatusCode);
        var nakama = host.Services.GetServices<NakamaApi.NakamaClient>().ToList();
        Assert.Contains(host.Nakama, nakama);
        // The registered gRPC client builds its own handler when first asked for.
        var factory = host.Services.GetRequiredService<Grpc.Net.ClientFactory.GrpcClientFactory>();
        Assert.NotNull(factory.CreateClient<NakamaApi.NakamaClient>("NakamaClient"));
        using var identity = host.Services.GetRequiredService<IHttpClientFactory>().CreateClient("identity");
        Assert.Equal("https://127.0.0.1:1/", identity.BaseAddress!.ToString());
        var oidc = host.Services.GetRequiredService<IOptionsMonitor<OpenIdConnectOptions>>().Get(OpenIdConnectDefaults.AuthenticationScheme);
        Assert.IsType<IdentityRoute>(oidc.BackchannelHttpHandler);
    }

    [Fact]
    public async Task TheRealClientForTheIdentityServiceUsesMutualTls()
    {
        using var certs = new Certificates("localhost");
        using var host = new Host();
        foreach (var (key, value) in certs.Settings()) host.Settings[key] = value;
        host.Settings["Identity:Url"] = "https://127.0.0.1:1";
        // Put the gateway's own handler back in front of the fake.
        host.Replace = services => services.AddHttpClient("identity").ConfigurePrimaryHttpMessageHandler(
            provider => provider.GetRequiredService<Aiworld.Platform.Mtls>().Handler("localhost"));
        using var identity = host.Services.GetRequiredService<IHttpClientFactory>().CreateClient("identity");
        await Assert.ThrowsAsync<HttpRequestException>(() => identity.GetAsync(Path("/keys")));
    }

    [Fact]
    public async Task SignInCallsGoStraightToTheIdentityService()
    {
        var seen = new Capture();
        using var client = new HttpMessageInvoker(new IdentityRoute(new Uri("https://play.test"), new Uri("https://identity:8443")) { InnerHandler = seen });
        using var ours = new HttpRequestMessage(HttpMethod.Get, "https://play.test/auth/x");
        await client.SendAsync(ours, CancellationToken.None);
        Assert.Equal("https://identity:8443/auth/x", ours.RequestUri!.ToString());
        Assert.Equal("play.test", ours.Headers.Host);
        using var other = new HttpRequestMessage(HttpMethod.Get, "https://elsewhere.test/");
        await client.SendAsync(other, CancellationToken.None);
        Assert.Equal("https://elsewhere.test/", other.RequestUri!.ToString());
        using var none = new HttpRequestMessage();
        await client.SendAsync(none, CancellationToken.None);
        Assert.Null(none.RequestUri);
    }

    private sealed class Capture : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage());
    }

    [Fact]
    public void RequiredSettingsAreRequired()
    {
        var options = GatewayOptions.From(new ConfigurationBuilder().Build(), false);
        Assert.Equal("http://localhost:8080", options.PublicUrl);
        Assert.Equal("identity", options.Identity.Host);
        Assert.Equal("nakama", options.NakamaGrpc.Host);
        Assert.Contains("Nakama:ServerKey", Assert.Throws<InvalidOperationException>(() => options.Required("Nakama:ServerKey")).Message, StringComparison.Ordinal);
    }

    private static Host Portal(string? team)
    {
        var host = new Host();
        host.Settings["Admin:Host"] = "admin.test";
        host.Settings["Admin:AccessTeam"] = team;
        host.Settings["Admin:AccessAudience"] = "portal";
        return host;
    }

    [Fact]
    public async Task StaffCallsAreOnlyServedOnThePortalsOwnName()
    {
        using var host = Portal("");
        var site = host.Browser();
        var portal = host.Browser("http://admin.test");
        foreach (var path in new[] { "/bff/rpc/admin_players", "/api/rpc/admin_players" })
            Assert.Equal(HttpStatusCode.NotFound, (await site.SendAsync(Host.Request(HttpMethod.Post, path))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await portal.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/admin_players"))).StatusCode);
        Assert.Contains("\"staffHere\":false", await site.GetStringAsync(Path("/bff/user")), StringComparison.Ordinal);
        Assert.Contains("\"staffHere\":true", await portal.GetStringAsync(Path("/bff/user")), StringComparison.Ordinal);
    }

    [Fact]
    public async Task AnEmptyPortalNameMeansOneSiteForEverything()
    {
        using var host = new Host();
        host.Settings["Admin:Host"] = "";
        Assert.Contains("\"staffHere\":true", await host.Browser().GetStringAsync(Path("/bff/user")), StringComparison.Ordinal);
    }

    [Fact]
    public async Task AccessTokensAreCheckedOnThePortal()
    {
        using var rsa = RSA.Create(2048);
        var signing = new RsaSecurityKey(rsa) { KeyId = "k" };
        using var host = Portal("team");
        host.Replace = services => services.Configure<JwtBearerOptions>("access", o =>
        {
            var keys = new OpenIdConnectConfiguration();
            keys.SigningKeys.Add(signing);
            o.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(keys);
        });
        var portal = host.Browser("http://admin.test");
        Assert.Equal(HttpStatusCode.Forbidden, (await portal.GetAsync(Path("/health"))).StatusCode);
        var request = new HttpRequestMessage(HttpMethod.Get, Path("/health"));
        request.Headers.Add("Cf-Access-Jwt-Assertion", new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = "https://team.cloudflareaccess.com",
            Audience = "portal",
            Expires = DateTime.UtcNow.AddMinutes(5),
            SigningCredentials = new SigningCredentials(signing, SecurityAlgorithms.RsaSha256),
        }));
        Assert.Equal(HttpStatusCode.OK, (await portal.SendAsync(request)).StatusCode);
        // The rest of the site is not behind Access.
        Assert.Equal(HttpStatusCode.OK, (await host.Browser().GetAsync(Path("/health"))).StatusCode);
    }

    [Fact]
    public async Task AccessPublishesBareSigningKeys()
    {
        using var rsa = RSA.Create(2048);
        var parameters = rsa.ExportParameters(false);
        var jwks = $"{{\"keys\":[{{\"kty\":\"RSA\",\"use\":\"sig\",\"kid\":\"k\",\"n\":\"{Base64UrlEncoder.Encode(parameters.Modulus)}\",\"e\":\"{Base64UrlEncoder.Encode(parameters.Exponent)}\"}}]}}";
        var found = await new AdminPortal.KeySet().GetConfigurationAsync("https://team.test/certs", new Documents(jwks), CancellationToken.None);
        Assert.Equal("k", Assert.Single(found.SigningKeys).KeyId);
    }

    private sealed class Documents(string text) : IDocumentRetriever
    {
        public Task<string> GetDocumentAsync(string address, CancellationToken cancel) => Task.FromResult(text);
    }
}
