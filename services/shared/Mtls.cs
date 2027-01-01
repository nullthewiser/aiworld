// Mutual TLS for traffic inside the platform. Active when Tls:Cert is set.
// Certificates are PEM files issued by the internal CA and re-read when they change.
using System.Net.Security;
using System.Security.Cryptography.X509Certificates;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.AspNetCore.Server.Kestrel.Https;

namespace Aiworld.Platform;

public sealed class Mtls
{
    private readonly string _cert, _key, _ca;
    private readonly Lock _gate = new();
    private (DateTime Stamp, X509Certificate2 Leaf)? _cached;

    private Mtls(string cert, string key, string ca) => (_cert, _key, _ca) = (cert, key, ca);

    public static Mtls? From(IConfiguration config) => config["Tls:Cert"] is { Length: > 0 } cert
        ? new Mtls(cert, Required(config, "Tls:Key"), Required(config, "Tls:Ca"))
        : null;

    private static string Required(IConfiguration c, string k) => c[k] ?? throw new InvalidOperationException(k + " is required");

    public X509Certificate2 Certificate()
    {
        lock (_gate)
        {
            var stamp = File.GetLastWriteTimeUtc(_cert);
            if (_cached is { } c && c.Stamp == stamp) return c.Leaf;
            // Windows cannot use a key read straight from PEM for TLS, so it is loaded again as PKCS#12.
            using var pem = X509Certificate2.CreateFromPemFile(_cert, _key);
            var leaf = X509CertificateLoader.LoadPkcs12(pem.Export(X509ContentType.Pkcs12), null);
            _cached = (stamp, leaf);
            return leaf;
        }
    }

    /// <summary>True when the certificate chains to the internal CA (and nothing else).</summary>
    public bool Trusted(X509Certificate2 certificate)
    {
        using var ca = X509CertificateLoader.LoadCertificateFromFile(_ca);
        using var chain = new X509Chain();
        chain.ChainPolicy.TrustMode = X509ChainTrustMode.CustomRootTrust;
        chain.ChainPolicy.CustomTrustStore.Add(ca);
        chain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;
        return chain.Build(certificate);
    }

    /// <summary>Client side: present our certificate, accept only the internal CA and the expected name.</summary>
    /// <param name="serverName">Expected server name, when the Host header differs from the address dialled
    /// (.NET would otherwise check the certificate against the Host header).</param>
    public SocketsHttpHandler Handler(string? serverName = null) => new()
    {
        SslOptions = new SslClientAuthenticationOptions
        {
            LocalCertificateSelectionCallback = (_, _, _, _, _) => Certificate(),
            RemoteCertificateValidationCallback = (_, cert, _, errors) =>
                cert is X509Certificate2 server
                && (serverName is null
                    ? (errors & SslPolicyErrors.RemoteCertificateNameMismatch) == 0
                    : server.MatchesHostname(serverName, allowCommonName: false))
                && Trusted(server),
        },
        PooledConnectionLifetime = TimeSpan.FromMinutes(10),
        UseProxy = false, // internal traffic never leaves through a proxy
        AllowAutoRedirect = false,
        UseCookies = false,
    };
}

public static class MtlsHosting
{
    /// <summary>Server side: HTTPS on Tls:Port (8443), only for clients with a certificate named in Tls:Clients.</summary>
    public static Mtls? AddMtls(this WebApplicationBuilder builder)
    {
        var mtls = Mtls.From(builder.Configuration);
        if (mtls is null) return null;
        var allowed = (builder.Configuration["Tls:Clients"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToHashSet();
        builder.Services.AddSingleton(mtls);
        var https = Https(mtls, allowed);
        void Listen(ListenOptions listen) => listen.UseHttps(https);
        var port = builder.Configuration.GetValue("Tls:Port", 8443);
        builder.WebHost.ConfigureKestrel(k => k.ListenAnyIP(port, Listen));
        return mtls;
    }

    private static HttpsConnectionAdapterOptions Https(Mtls mtls, HashSet<string> allowed) => new()
    {
        ServerCertificateSelector = (_, _) => mtls.Certificate(),
        ClientCertificateMode = ClientCertificateMode.RequireCertificate,
        ClientCertificateValidation = (cert, _, _) =>
            allowed.Contains(cert.GetNameInfo(X509NameType.SimpleName, false)) && mtls.Trusted(cert),
    };
}
