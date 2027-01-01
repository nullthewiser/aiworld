using System.Net.Http.Headers;
using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

namespace Aiworld.Gateway;

/// <summary>Managing API keys is for a person signed in here. A key's token is refused by the identity service.</summary>
static class KeyEndpoints
{
    public static void MapKeys(this WebApplication app)
    {
        var keys = app.MapGroup("/bff/keys")
            .RequireAuthorization(p => p.AddAuthenticationSchemes(CookieAuthenticationDefaults.AuthenticationScheme).RequireAuthenticatedUser())
            .RequireRateLimiting("player");
        keys.MapGet("", (HttpContext http, IHttpClientFactory clients) => SendAsync(http, clients, HttpMethod.Get, "keys"));
        keys.MapPost("", (HttpContext http, IHttpClientFactory clients) => SendAsync(http, clients, HttpMethod.Post, "keys"));
        keys.MapDelete("/{id}", (string id, HttpContext http, IHttpClientFactory clients) => SendAsync(http, clients, HttpMethod.Delete, "keys/" + Uri.EscapeDataString(id)));
    }

    private static async Task<IResult> SendAsync(HttpContext http, IHttpClientFactory clients, HttpMethod method, string path)
    {
        if (http.Request.Headers["X-CSRF"] != "1") return Results.StatusCode(403);
        using var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", await http.GetTokenAsync("access_token"));
        if (method == HttpMethod.Post)
        {
            using var reader = new StreamReader(http.Request.Body);
            request.Content = new StringContent(await reader.ReadToEndAsync(), Encoding.UTF8, "application/json");
        }
        using var response = await clients.CreateClient("identity").SendAsync(request, http.RequestAborted);
        if (response.StatusCode == System.Net.HttpStatusCode.NoContent) return Results.NoContent();
        var body = await response.Content.ReadAsStringAsync(http.RequestAborted);
        return Results.Content(body, "application/json", Encoding.UTF8, (int)response.StatusCode);
    }
}
