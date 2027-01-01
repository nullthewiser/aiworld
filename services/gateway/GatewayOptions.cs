namespace Aiworld.Gateway;

/// <summary>The gateway's settings, read once.</summary>
sealed record GatewayOptions(string PublicUrl, Uri Identity, Uri NakamaGrpc, bool Development, IConfiguration Config)
{
    public static GatewayOptions From(IConfiguration config, bool development) => new(
        (config["PublicUrl"] ?? "http://localhost:8080").TrimEnd('/'),
        new Uri(config["Identity:Url"] ?? "http://identity:8080"),
        new Uri(config["Nakama:Grpc"] ?? "http://nakama:7349"),
        development,
        config);

    public string Required(string key) => Config[key] ?? throw new InvalidOperationException(key + " is required");
}
