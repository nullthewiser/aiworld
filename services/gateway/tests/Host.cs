using System.Net;
using System.Security.Claims;
using Aiworld.Testing;
using Grpc.Core;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Nakama.Protobuf;
using NakamaApi = Nakama.Protobuf.Nakama;

namespace Aiworld.Gateway.Tests;

/// <summary>The game server as the gateway sees it. Each call is recorded; failures can be arranged.</summary>
sealed class FakeNakama : NakamaApi.NakamaClient
{
    public List<string> SignIns { get; } = [];
    public List<(Rpc Rpc, string Authorization)> Calls { get; } = [];
    public List<string> Correlations { get; } = [];
    public StatusCode? SignInFails { get; set; }
    public StatusCode? CallFails { get; set; }
    /// <summary>Holds sign-ins unanswered until it is released.</summary>
    public TaskCompletionSource? HoldSignIn { get; set; }

    public override AsyncUnaryCall<Session> AuthenticateCustomAsync(AuthenticateCustomRequest request, Metadata? headers = null, DateTime? deadline = null, CancellationToken cancellationToken = default)
    {
        SignIns.Add(request.Account.Vars["token"]);
        var session = new Session { Token = "session-" + SignIns.Count };
        if (HoldSignIn is not { } hold) return Reply(session, SignInFails);
        return new(hold.Task.ContinueWith(_ => session, TaskScheduler.Default), Task.FromResult(new Metadata()), () => Status.DefaultSuccess, () => [], () => { });
    }

    public override AsyncUnaryCall<Rpc> RpcFuncAsync(Rpc request, Metadata? headers = null, DateTime? deadline = null, CancellationToken cancellationToken = default)
    {
        Calls.Add((request, headers!.GetValue("authorization")!));
        Correlations.Add(headers!.GetValue("x-correlation-id")!);
        return Reply(new Rpc { Payload = "{\"ok\":true}" }, CallFails);
    }

    private static AsyncUnaryCall<T> Reply<T>(T value, StatusCode? failure) => new(
        failure is { } code ? Task.FromException<T>(new RpcException(new Status(code, "no"))) : Task.FromResult(value),
        Task.FromResult(new Metadata()), () => Status.DefaultSuccess, () => [], () => { });
}

/// <summary>The identity service as the gateway's own HTTP client sees it.</summary>
sealed class FakeIdentity : HttpMessageHandler
{
    public List<(HttpMethod Method, string Path, string? Token, string? Body)> Calls { get; } = [];
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var body = request.Content is null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
        Calls.Add((request.Method, request.RequestUri!.AbsolutePath, request.Headers.Authorization?.Parameter, body));
        return new HttpResponseMessage(Status) { Content = new StringContent("[]") };
    }
}

sealed class Host : WebApplicationFactory<Program>
{
    public Dictionary<string, string?> Settings { get; } = new()
    {
        ["GatewaySecret"] = "only-for-tests",
        ["Nakama:ServerKey"] = "server-key",
        // Nothing listens here, so proxied calls fail at once.
        ["Identity:Url"] = "http://127.0.0.1:1",
    };
    public string Environment { get; set; } = "Development";
    public Action<IServiceCollection> Replace { get; set; } = _ => { };
    public FakeNakama Nakama { get; } = new();
    public FakeIdentity Identity { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(Environment);
        foreach (var (key, value) in Settings) builder.UseSetting(key, value);
        builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<NakamaApi.NakamaClient>(Nakama);
            services.AddHttpClient("identity").ConfigurePrimaryHttpMessageHandler(() => Identity);
            services.Configure<OpenIdConnectOptions>(OpenIdConnectDefaults.AuthenticationScheme, o => o.Configuration = new OpenIdConnectConfiguration
            {
                Issuer = "http://localhost:8080/auth",
                AuthorizationEndpoint = "http://localhost:8080/auth/connect/authorize",
            });
            Replace(services);
        });
    }

    public HttpClient Browser(string url = "http://localhost:8080") =>
        CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = false, BaseAddress = new Uri(url) });

    /// <summary>The cookie a finished sign-in leaves in the browser.</summary>
    public string Cookie(string name, string? accessToken)
    {
        var identity = new ClaimsIdentity([new Claim("name", name)], CookieAuthenticationDefaults.AuthenticationScheme, "name", "role");
        var properties = new AuthenticationProperties();
        if (accessToken is not null) properties.StoreTokens([new AuthenticationToken { Name = "access_token", Value = accessToken }]);
        using var scope = Services.CreateScope();
        var http = new DefaultHttpContext { RequestServices = scope.ServiceProvider };
        http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity), properties).GetAwaiter().GetResult();
        return http.Response.Headers.SetCookie.ToString().Split(';')[0];
    }

    public static HttpRequestMessage Request(HttpMethod method, string path, string? cookie = null, bool fromPage = true, string? body = null)
    {
        var request = new HttpRequestMessage(method, new Uri(path, UriKind.Relative));
        if (cookie is not null) request.Headers.Add("Cookie", cookie);
        if (fromPage) request.Headers.Add("X-CSRF", "1");
        if (body is not null) request.Content = new StringContent(body);
        return request;
    }
}
