using System.Net;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Protocols;
using OpenIddict.Abstractions;
using OpenIddict.Client;
using OpenIddict.Client.AspNetCore;

namespace Aiworld.Identity.Tests;

public sealed class SignInTests
{
    private static Uri Path(string path) => new(path, UriKind.Relative);

    [Fact]
    public async Task ATestUserSignsInAndGetsTokens()
    {
        using var host = new Host();
        var stranger = host.Browser();
        var page = await stranger.GetStringAsync(Path("/auth/login?returnUrl=/play"));
        Assert.Contains("Test user", page, StringComparison.Ordinal);
        var authorize = await stranger.GetAsync(Path($"/auth/connect/authorize?client_id=gateway&response_type=code&redirect_uri={Uri.EscapeDataString(Host.Url + "/signin-oidc")}&code_challenge=x&code_challenge_method=S256"));
        Assert.StartsWith("/auth/login?returnUrl=", authorize.Headers.Location!.OriginalString, StringComparison.Ordinal);

        var bad = await stranger.PostAsync(Path("/auth/login/dev"), Host.Form(("name", "<x>")));
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        var browser = await Host.SignedIn(host, "Ada");
        var token = await Host.AccessToken(browser);
        var me = await Host.Json(await browser.SendAsync(Host.Bearer(HttpMethod.Get, "/auth/connect/userinfo", token)));
        Assert.Equal("dev:ada", me.GetProperty("sub").GetString());
        Assert.Equal("Ada", me.GetProperty("name").GetString());

        var out1 = await browser.GetAsync(Path("/auth/connect/logout"));
        Assert.Equal(HttpStatusCode.Redirect, out1.StatusCode);
        Assert.Equal("ok", await browser.GetStringAsync(Path("/auth/health")));
    }

    [Theory]
    [InlineData(null, "/")]
    [InlineData("", "/")]
    [InlineData("/", "/")]
    [InlineData("/play", "/play")]
    [InlineData("//elsewhere.test", "/")]
    [InlineData("/\\elsewhere.test", "/")]
    [InlineData("https://elsewhere.test", "/")]
    public void PeopleAreOnlySentBackToThisSite(string? asked, string sent) => Assert.Equal(sent, People.Local(asked));

    [Fact]
    public async Task WithNoSignInMethodThePageSaysSo()
    {
        using var host = new Host();
        host.Settings["DevLogin"] = "false";
        var browser = host.Browser();
        Assert.Contains("No sign-in method", await browser.GetStringAsync(Path("/auth/login")), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.NotFound, (await browser.GetAsync(Path("/auth/login/google"))).StatusCode);
    }

    private static Host WithProviders()
    {
        var host = new Host();
        foreach (var provider in new[] { "Microsoft", "Google", "Facebook" })
        {
            host.Settings[$"Providers:{provider}:ClientId"] = "id";
            host.Settings[$"Providers:{provider}:ClientSecret"] = "secret";
        }
        return host;
    }

    [Fact]
    public async Task EachConfiguredProviderIsOfferedAndCanBeChosen()
    {
        using var host = WithProviders();
        host.Replace = services => services.Configure<OpenIddictClientOptions>(Offline);
        var browser = host.Browser();
        var page = await browser.GetStringAsync(Path("/auth/login"));
        foreach (var provider in new[] { "Microsoft", "Google", "Facebook" })
            Assert.Contains("Continue with " + provider, page, StringComparison.Ordinal);
        var chosen = await browser.GetAsync(Path("/auth/login/microsoft?returnUrl=/play"));
        Assert.Equal("login.test", chosen.Headers.Location!.Host);
        Assert.Equal(3, host.Services.GetRequiredService<IOptions<OpenIddictClientOptions>>().Value.Registrations.Count);
    }

    // The providers' published settings, so that nothing is fetched from the internet.
    private static void Offline(OpenIddictClientOptions options)
    {
        foreach (var registration in options.Registrations)
        {
            registration.Configuration = new OpenIddictConfiguration
            {
                Issuer = registration.Issuer,
                AuthorizationEndpoint = new Uri("https://login.test/authorize"),
                TokenEndpoint = new Uri("https://login.test/token"),
                UserInfoEndpoint = new Uri("https://login.test/me"),
                ResponseTypesSupported = { "code" },
                ResponseModesSupported = { "query", "form_post" },
                GrantTypesSupported = { "authorization_code" },
                ScopesSupported = { "openid", "profile" },
                CodeChallengeMethodsSupported = { "S256" },
                TokenEndpointAuthMethodsSupported = { "client_secret_post" },
            };
            registration.ConfigurationManager = new StaticConfigurationManager<OpenIddictConfiguration>(registration.Configuration);
        }
    }

    [Theory]
    [InlineData("sub", "Grace", "microsoft:42")]
    [InlineData("id", null, "microsoft:42")]
    [InlineData("other", "Nobody", null)]
    [InlineData(null, null, null)]
    public async Task TheProvidersAnswerBecomesASession(string? claim, string? name, string? subject)
    {
        using var host = WithProviders();
        var answer = new ProviderAnswer(claim, name);
        host.Replace = services =>
        {
            // The handler would reject a made-up callback before it reached the route, so it is taken out.
            services.PostConfigure<OpenIddictClientOptions>(o => o.RedirectionEndpointUris.Clear());
            services.AddSingleton(answer);
            services.AddScoped<IAuthenticationService, FakeProvider>();
        };
        var browser = host.Browser();
        var reply = await browser.GetAsync(Path("/auth/callback/login/microsoft"));
        Assert.Equal(subject is null ? HttpStatusCode.Unauthorized : HttpStatusCode.Redirect, reply.StatusCode);
        Assert.Equal(subject, answer.SignedIn?.GetClaim(OpenIddictConstants.Claims.Subject));
        if (subject is not null) Assert.Equal(name ?? "Player", answer.SignedIn!.GetClaim(OpenIddictConstants.Claims.Name));
    }

    private sealed class ProviderAnswer(string? claim, string? name)
    {
        public ClaimsPrincipal? SignedIn { get; set; }

        public AuthenticateResult Result()
        {
            if (claim is null) return AuthenticateResult.NoResult();
            var identity = new ClaimsIdentity("provider");
            identity.AddClaim(new Claim(claim, "42"));
            if (name is not null) identity.AddClaim(new Claim(OpenIddictConstants.Claims.Name, name));
            return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), "provider"));
        }
    }

    private sealed class FakeProvider(ProviderAnswer answer, IAuthenticationSchemeProvider schemes, IAuthenticationHandlerProvider handlers, IClaimsTransformation transform, IOptions<AuthenticationOptions> options)
        : AuthenticationService(schemes, handlers, transform, options)
    {
        public override Task<AuthenticateResult> AuthenticateAsync(HttpContext context, string? scheme) =>
            scheme == OpenIddictClientAspNetCoreDefaults.AuthenticationScheme ? Task.FromResult(answer.Result()) : base.AuthenticateAsync(context, scheme);

        public override Task SignInAsync(HttpContext context, string? scheme, ClaimsPrincipal principal, AuthenticationProperties? properties)
        {
            answer.SignedIn = principal;
            return base.SignInAsync(context, scheme, principal, properties);
        }
    }
}
