using Aiworld.Platform;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Yarp.ReverseProxy.Configuration;
using Yarp.ReverseProxy.Transforms;
using NakamaApi = Nakama.Protobuf.Nakama;

namespace Aiworld.Gateway;

/// <summary>What sits behind the gateway, and how hard one caller may push it.</summary>
static class Backends
{
    public static void AddBackends(this IServiceCollection services, GatewayOptions options, Mtls? mtls)
    {
        services.AddMemoryCache();
        services.AddSingleton<Sessions>();
        var nakama = services.AddGrpcClient<NakamaApi.NakamaClient>(o => o.Address = options.NakamaGrpc);
        if (mtls is not null) nakama.ConfigurePrimaryHttpMessageHandler(() => mtls.Handler());
        services.AddRateLimiter(o =>
        {
            // Scripts are limited by address, so made-up tokens cannot multiply the allowance.
            o.AddPolicy("script", http => RateLimitPartition.GetFixedWindowLimiter(
                Address(http),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1) }));
            o.RejectionStatusCode = 429;
            o.AddPolicy("player", http => RateLimitPartition.GetFixedWindowLimiter(
                http.User.Identity!.Name ?? Address(http),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 120, Window = TimeSpan.FromMinutes(1) }));
        });
        // Calls to the identity service on a player's behalf (API keys).
        var identity = services.AddHttpClient("identity", c => c.BaseAddress = options.Identity);
        if (mtls is not null) identity.ConfigurePrimaryHttpMessageHandler(() => mtls.Handler(options.Identity.Host));
        AddIdentityProxy(services, options.Identity, mtls);
        // Traefik is the only client that can reach us (mutual TLS), so its forwarded headers are trusted.
        services.Configure<ForwardedHeadersOptions>(o =>
        {
            o.ForwardedHeaders = ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedFor;
            o.KnownIPNetworks.Clear();
            o.KnownProxies.Clear();
            // With Cloudflare in front there is one more hop before the visitor's own address.
            o.ForwardLimit = options.Config.GetValue("Proxies:Hops", 1);
        });
    }

    private static string Address(HttpContext http) => http.Connection.RemoteIpAddress?.ToString() ?? "anonymous";

    private static void AddIdentityProxy(IServiceCollection services, Uri identity, Mtls? mtls) =>
        services.AddReverseProxy()
            .LoadFromMemory(
                [new RouteConfig { RouteId = "auth", ClusterId = "identity", Match = new RouteMatch { Path = "/auth/{**rest}" } }],
                [new ClusterConfig { ClusterId = "identity", Destinations = new Dictionary<string, DestinationConfig> { ["a"] = new() { Address = identity.ToString() } } }])
            .AddTransforms(t => t.AddOriginalHost(true))
            .ConfigureHttpClient((_, handler) =>
            {
                if (mtls is not null) handler.SslOptions = mtls.Handler(identity.Host).SslOptions;
            });
}
