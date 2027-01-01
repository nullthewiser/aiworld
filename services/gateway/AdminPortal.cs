using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Aiworld.Gateway;

/// <summary>
/// The admin portal on its own host name. Staff calls are only served there, and when Cloudflare Access guards it,
/// its signed token is checked here too, so reaching the server directly does not get around it.
/// </summary>
static class AdminPortal
{
    private const string Scheme = "access";

    public static void AddAdminPortal(this IServiceCollection services, GatewayOptions options)
    {
        if (AccessTeam(options) is not { } team) return;
        var issuer = $"https://{team}.cloudflareaccess.com";
        var audience = options.Required("Admin:AccessAudience");
        services.AddAuthentication().AddJwtBearer(Scheme, o =>
        {
            o.ConfigurationManager = new ConfigurationManager<OpenIdConnectConfiguration>(issuer + "/cdn-cgi/access/certs", new KeySet(), new HttpDocumentRetriever());
            o.TokenValidationParameters = new TokenValidationParameters { ValidIssuer = issuer, ValidAudience = audience };
            o.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    context.Token = context.Request.Headers["Cf-Access-Jwt-Assertion"];
                    return Task.CompletedTask;
                },
            };
        });
    }

    public static void UseAdminPortal(this WebApplication app, GatewayOptions options)
    {
        if (Host(options) is not { } host) return;
        var guarded = AccessTeam(options) is not null;
        app.Use(async (http, next) =>
        {
            var onPortal = string.Equals(http.Request.Host.Host, host, StringComparison.OrdinalIgnoreCase);
            if (!onPortal && IsStaffCall(http.Request.Path)) http.Response.StatusCode = StatusCodes.Status404NotFound;
            else if (onPortal && guarded && !(await http.AuthenticateAsync(Scheme)).Succeeded) http.Response.StatusCode = StatusCodes.Status403Forbidden;
            else await next(http);
        });
    }

    /// <summary>Whether the staff screen belongs on the host this request came to.</summary>
    public static bool StaffHere(GatewayOptions options, HttpRequest request) =>
        Host(options) is not { } host || string.Equals(request.Host.Host, host, StringComparison.OrdinalIgnoreCase);

    private static bool IsStaffCall(PathString path) =>
        path.ToString() is var value && (value.StartsWith("/bff/rpc/admin_", StringComparison.OrdinalIgnoreCase) || value.StartsWith("/api/rpc/admin_", StringComparison.OrdinalIgnoreCase));

    private static string? Host(GatewayOptions options) => Setting(options, "Admin:Host");

    private static string? AccessTeam(GatewayOptions options) => Setting(options, "Admin:AccessTeam");

    // Compose passes unset variables as empty strings.
    private static string? Setting(GatewayOptions options, string key) => options.Config[key] is { Length: > 0 } value ? value : null;

    // Access publishes bare signing keys rather than a full OpenID discovery document.
    internal sealed class KeySet : IConfigurationRetriever<OpenIdConnectConfiguration>
    {
        public async Task<OpenIdConnectConfiguration> GetConfigurationAsync(string address, IDocumentRetriever retriever, CancellationToken cancel)
        {
            var found = new OpenIdConnectConfiguration();
            foreach (var key in new JsonWebKeySet(await retriever.GetDocumentAsync(address, cancel)).GetSigningKeys()) found.SigningKeys.Add(key);
            return found;
        }
    }
}
