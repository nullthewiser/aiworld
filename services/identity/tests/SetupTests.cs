using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using OpenIddict.Abstractions;
using OpenIddict.Client;
using OpenIddict.Server;

namespace Aiworld.Identity.Tests;

public sealed class SetupTests
{
    private static IdentityOptions Options(bool development, params (string, string)[] settings) => IdentityOptions.From(
        new ConfigurationBuilder().AddInMemoryCollection(settings.ToDictionary(s => s.Item1, s => (string?)s.Item2)).Build(), development);

    private static ServiceProvider Build(IdentityOptions options)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddTokenServer(options);
        return services.BuildServiceProvider();
    }

    [Fact]
    public void SettingsHaveSafeDefaults()
    {
        var options = Options(false, ("DevLogin", "true"), ("PublicUrl", "https://x.test/"), ("AdminUrl", ""));
        Assert.False(options.DevLogin);
        Assert.Equal("https://x.test", options.PublicUrl);
        Assert.Null(options.AdminUrl);
        Assert.Equal("http://localhost:8080", Options(true).PublicUrl);
        Assert.Throws<InvalidOperationException>(() => options.Required("GatewaySecret"));
    }

    [Fact]
    public void ADatabaseAddressMeansPostgres()
    {
        using var services = Build(Options(true, ("ConnectionStrings:Identity", "Host=db")));
        using var scope = services.CreateScope();
        Assert.Contains("Npgsql", scope.ServiceProvider.GetRequiredService<DbContext>().Database.ProviderName!, StringComparison.Ordinal);
    }

    private static string Certificate(X509KeyUsageFlags usage)
    {
        using var key = RSA.Create(2048);
        var request = new CertificateRequest("CN=tokens", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        request.CertificateExtensions.Add(new X509KeyUsageExtension(usage, true));
        using var certificate = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(1));
        var file = System.IO.Path.GetTempFileName();
        File.WriteAllBytes(file, certificate.Export(X509ContentType.Pkcs12, "pw"));
        return file;
    }

    [Fact]
    public void ProductionUsesTheGivenCertificates()
    {
        using var services = Build(Options(false,
            ("Certificates:Password", "pw"),
            ("Certificates:Encryption", Certificate(X509KeyUsageFlags.KeyEncipherment)),
            ("Certificates:Signing", Certificate(X509KeyUsageFlags.DigitalSignature)),
            ("Providers:Microsoft:ClientId", "id"),
            ("Providers:Microsoft:ClientSecret", "secret")));
        var server = services.GetRequiredService<IOptions<OpenIddictServerOptions>>().Value;
        Assert.Single(server.SigningCredentials);
        Assert.Single(server.EncryptionCredentials);
        Assert.Single(services.GetRequiredService<IOptions<OpenIddictClientOptions>>().Value.Registrations);
    }

    [Fact]
    public async Task TheAdminPortalAddressIsAllowedBackAfterARestartToo()
    {
        foreach (var admin in new[] { null, "https://admin.test/" })
        {
            using var host = new Host();
            host.Settings["AdminUrl"] = admin;
            await using var scope = host.Services.CreateAsyncScope();
            var apps = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
            var gateway = await apps.FindByClientIdAsync("gateway");
            var allowed = await apps.GetRedirectUrisAsync(gateway!);
            Assert.Equal(admin is null ? 1 : 2, allowed.Length);
        }
    }
}
