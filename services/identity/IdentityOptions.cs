namespace Aiworld.Identity;

/// <summary>The identity service's settings, read once.</summary>
sealed record IdentityOptions(string PublicUrl, bool Development, bool DevLogin, string? Database, string[] Providers, IConfiguration Config)
{
    private static readonly string[] Known = ["Microsoft", "Google", "Facebook"];

    public static IdentityOptions From(IConfiguration config, bool development) => new(
        (config["PublicUrl"] ?? "http://localhost:8080").TrimEnd('/'),
        development,
        development && config.GetValue<bool>("DevLogin"),
        config.GetConnectionString("Identity"),
        [.. Known.Where(p => !string.IsNullOrEmpty(config[$"Providers:{p}:ClientId"]))],
        config);

    /// <summary>The admin portal, when it has its own address: sign-in returns there too.</summary>
    public string? AdminUrl => Config["AdminUrl"] is { Length: > 0 } url ? url.TrimEnd('/') : null;

    public string Required(string key) => Config[key] ?? throw new InvalidOperationException(key + " is required");
}
