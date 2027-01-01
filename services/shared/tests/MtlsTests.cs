using System.Diagnostics.Metrics;
using System.Net.Security;
using System.Security.Cryptography.X509Certificates;
using Aiworld.Platform;
using Aiworld.Testing;
using Microsoft.Extensions.Options;
using OpenTelemetry.Exporter;

namespace Aiworld.Platform.Tests;

public sealed class MtlsTests : IDisposable
{
    private readonly Certificates _certs = new("localhost");

    public void Dispose() => _certs.Dispose();

    private static IConfiguration Config(Dictionary<string, string?> values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values).Build();

    private Mtls Mtls() => Aiworld.Platform.Mtls.From(Config(_certs.Settings()))!;

    [Fact]
    public void OffUnlessACertificateIsNamed()
    {
        Assert.Null(Aiworld.Platform.Mtls.From(Config([])));
        Assert.Null(Aiworld.Platform.Mtls.From(Config(new() { ["Tls:Cert"] = "" })));
    }

    [Theory]
    [InlineData("Tls:Key")]
    [InlineData("Tls:Ca")]
    public void HalfASetupIsAnError(string missing)
    {
        var settings = _certs.Settings();
        settings.Remove(missing);
        var error = Assert.Throws<InvalidOperationException>(() => Aiworld.Platform.Mtls.From(Config(settings)));
        Assert.Contains(missing, error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void TheCertificateIsReadAgainOnlyWhenTheFileChanges()
    {
        var mtls = Mtls();
        var first = mtls.Certificate();
        Assert.Same(first, mtls.Certificate());
        File.SetLastWriteTimeUtc(_certs.Cert, DateTime.UtcNow.AddMinutes(1));
        Assert.NotSame(first, mtls.Certificate());
    }

    [Fact]
    public void OnlyTheInternalCaIsTrusted()
    {
        var mtls = Mtls();
        Assert.True(mtls.Trusted(mtls.Certificate()));
        using var stranger = Certificates.Authority();
        Assert.False(mtls.Trusted(stranger));
    }

    [Fact]
    public void TheClientChecksTheNameAndTheCa()
    {
        var mtls = Mtls();
        var server = mtls.Certificate();
        using var stranger = Certificates.Authority();
        var byHost = mtls.Handler().SslOptions;
        var byName = mtls.Handler("localhost").SslOptions;
        bool Accepts(SslClientAuthenticationOptions o, X509Certificate? cert, SslPolicyErrors errors) =>
            o.RemoteCertificateValidationCallback!(this, cert, null, errors);

        Assert.Same(server, byHost.LocalCertificateSelectionCallback!(this, "x", [], null, []));
        Assert.True(Accepts(byHost, server, SslPolicyErrors.RemoteCertificateChainErrors));
        Assert.False(Accepts(byHost, server, SslPolicyErrors.RemoteCertificateNameMismatch));
        Assert.True(Accepts(byName, server, SslPolicyErrors.RemoteCertificateNameMismatch));
        Assert.False(Accepts(mtls.Handler("elsewhere").SslOptions, server, SslPolicyErrors.None));
        Assert.False(Accepts(byHost, stranger, SslPolicyErrors.None));
        Assert.False(Accepts(byHost, null, SslPolicyErrors.None));
    }

    [Fact]
    public async Task TheServerOnlyAnswersNamedClients()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Configuration.AddInMemoryCollection(_certs.Settings("localhost, friend"));
        builder.Configuration["Tls:Port"] = "0";
        var mtls = builder.AddMtls()!;
        await using var app = builder.Build();
        app.MapGet("/", () => "hello");
        await app.StartAsync(TestContext);
        var url = new Uri($"https://localhost:{new Uri(app.Urls.Single()).Port}/");

        using var client = new HttpClient(mtls.Handler());
        Assert.Equal("hello", await client.GetStringAsync(url, TestContext));

        using var stranger = _certs.Issue("stranger");
        var handler = mtls.Handler();
        handler.SslOptions.LocalCertificateSelectionCallback = (_, _, _, _, _) => stranger;
        using var refused = new HttpClient(handler);
        await Assert.ThrowsAsync<HttpRequestException>(() => refused.GetStringAsync(url, TestContext));
        await app.StopAsync(TestContext);
    }

    [Fact]
    public void WithoutCertificatesTheServerIsLeftAlone()
    {
        var builder = WebApplication.CreateBuilder();
        Assert.Null(builder.AddMtls());
        builder.Configuration.AddInMemoryCollection(_certs.Settings());
        builder.Configuration["Tls:Clients"] = null;
        Assert.NotNull(builder.AddMtls());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task TelemetryExportsWhenAnEndpointIsSet(bool secured)
    {
        var builder = WebApplication.CreateBuilder();
        if (secured) builder.Configuration.AddInMemoryCollection(_certs.Settings());
        builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"] = "http://localhost:4318";
        builder.AddTelemetry();
        await using var app = builder.Build();
        var options = app.Services.GetRequiredService<IOptions<OtlpExporterOptions>>().Value;
        using var client = options.HttpClientFactory();
        Assert.NotNull(client);
    }

    [Fact]
    public async Task TelemetryStaysOffWithoutAnEndpoint()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"] = "";
        var before = builder.Services.Count;
        builder.AddTelemetry();
        Assert.Equal(before, builder.Services.Count);
        await using var app = builder.Build();
    }

    [Fact]
    public void SignInsAndActionsAreCounted()
    {
        var seen = new List<string>();
        using var listener = new MeterListener();
        listener.InstrumentPublished = (instrument, l) =>
        {
            if (instrument.Meter == AppMetrics.Meter) l.EnableMeasurementEvents(instrument);
        };
        listener.SetMeasurementEventCallback<long>((instrument, _, _, _) => seen.Add(instrument.Name));
        listener.Start();
        AppMetrics.Logins.Add(1);
        AppMetrics.Actions.Add(1);
        Assert.Equal(["aiworld.logins", "aiworld.actions"], seen);
    }

    private static CancellationToken TestContext => CancellationToken.None;
}
