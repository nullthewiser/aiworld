using OpenIddict.Abstractions;
using Aiworld.Platform;
using System.Text.Encodings.Web;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using OpenIddict.Client.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Aiworld.Identity;

/// <summary>The sign-in page and the routes behind its choices.</summary>
static partial class LoginEndpoints
{
    public static void MapLogin(this WebApplication app, IdentityOptions options)
    {
        app.MapGet("/login", (string? returnUrl) => Page(options, People.Local(returnUrl)));
        if (options.DevLogin) app.MapPost("/login/dev", (HttpContext http, ILoggerFactory logs) => DevSignInAsync(http, logs.CreateLogger("Aiworld.SignIn")));
        app.MapGet("/login/{provider}", (string provider, string? returnUrl) => Challenge(options, provider, People.Local(returnUrl)));
        if (options.Providers.Length > 0)
            app.MapMethods("/callback/login/{provider}", ["GET", "POST"], (string provider, HttpContext http, ILoggerFactory logs) => CallbackAsync(provider, http, logs.CreateLogger("Aiworld.SignIn")));
    }

    [GeneratedRegex("^[A-Za-z0-9_-]{2,20}$")]
    private static partial Regex TestName();

    [LoggerMessage(Level = LogLevel.Information, Message = "Signed in with {Provider}")]
    private static partial void SignedIn(ILogger logger, string provider);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sign in with {Provider} failed: no subject returned")]
    private static partial void Rejected(ILogger logger, string provider);

    private static IResult Page(IdentityOptions options, string back)
    {
        var links = string.Concat(options.Providers.Select(p => $"<p><a href=\"/auth/login/{p.ToLowerInvariant()}?returnUrl={Uri.EscapeDataString(back)}\">Continue with {p}</a></p>"));
        var form = options.DevLogin ? $"<form method=\"post\" action=\"/auth/login/dev\"><input type=\"hidden\" name=\"returnUrl\" value=\"{HtmlEncoder.Default.Encode(back)}\"><label>Test user <input name=\"name\" required></label> <button>Sign in</button></form>" : "";
        var none = links.Length + form.Length == 0 ? "<p>No sign-in method is configured.</p>" : "";
        return Results.Content($"<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>Sign in</title><h1>Sign in</h1>{links}{form}{none}", "text/html");
    }

    private static async Task<IResult> DevSignInAsync(HttpContext http, ILogger logger)
    {
        var form = await http.Request.ReadFormAsync();
        var name = form["name"].ToString();
        if (!TestName().IsMatch(name)) return Results.BadRequest("2-20 letters or digits");
        await CompleteAsync(http, logger, "dev", "dev:" + name.ToLowerInvariant(), name);
        return Results.Redirect(People.Local(form["returnUrl"]));
    }

    private static IResult Challenge(IdentityOptions options, string provider, string back)
    {
        var name = options.Providers.FirstOrDefault(p => p.Equals(provider, StringComparison.OrdinalIgnoreCase));
        return name is null ? Results.NotFound() : Results.Challenge(
            new AuthenticationProperties(new Dictionary<string, string?> { [OpenIddictClientAspNetCoreConstants.Properties.ProviderName] = name }) { RedirectUri = back },
            [OpenIddictClientAspNetCoreDefaults.AuthenticationScheme]);
    }

    private static async Task<IResult> CallbackAsync(string provider, HttpContext http, ILogger logger)
    {
        var result = await http.AuthenticateAsync(OpenIddictClientAspNetCoreDefaults.AuthenticationScheme);
        var principal = result.Principal;
        var id = principal?.GetClaim(Claims.Subject) ?? principal?.GetClaim("id");
        var key = provider.ToLowerInvariant();
        if (principal is null || id is null)
        {
            Rejected(logger, key);
            return Results.Unauthorized();
        }
        await CompleteAsync(http, logger, key, $"{key}:{id}", principal.GetClaim(Claims.Name) ?? "Player");
        return Results.Redirect(People.Local(result.Properties!.RedirectUri));
    }

    private static async Task CompleteAsync(HttpContext http, ILogger logger, string provider, string subject, string name)
    {
        AppMetrics.Logins.Add(1, new KeyValuePair<string, object?>("provider", provider));
        SignedIn(logger, provider);
        await http.SignInAsync(People.Person(subject, name, CookieAuthenticationDefaults.AuthenticationScheme));
    }
}
