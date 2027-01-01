using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;

namespace Aiworld.Testing;

/// <summary>A throwaway internal CA and certificates issued by it, written as PEM files.</summary>
sealed class Certificates : IDisposable
{
    private readonly string _dir = Directory.CreateTempSubdirectory("certs").FullName;
    private readonly X509Certificate2 _authority;

    public Certificates(string name = "gateway")
    {
        _authority = Authority();
        File.WriteAllText(Ca, _authority.ExportCertificatePem());
        using var leaf = Issue(name);
        File.WriteAllText(Cert, leaf.ExportCertificatePem());
        File.WriteAllText(Key, leaf.GetRSAPrivateKey()!.ExportPkcs8PrivateKeyPem());
    }

    public string Cert => Path.Combine(_dir, "tls.crt");
    public string Key => Path.Combine(_dir, "tls.key");
    public string Ca => Path.Combine(_dir, "ca.crt");

    public static X509Certificate2 Authority()
    {
        using var key = RSA.Create(2048);
        var request = new CertificateRequest("CN=test-ca", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        request.CertificateExtensions.Add(new X509BasicConstraintsExtension(true, false, 0, true));
        return request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(2));
    }

    public X509Certificate2 Issue(string name)
    {
        using var key = RSA.Create(2048);
        var request = new CertificateRequest("CN=" + name, key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        var names = new SubjectAlternativeNameBuilder();
        names.AddDnsName(name);
        names.AddDnsName("localhost");
        request.CertificateExtensions.Add(names.Build());
        using var signed = request.Create(_authority, DateTimeOffset.UtcNow.AddHours(-1), DateTimeOffset.UtcNow.AddDays(1), RandomNumberGenerator.GetBytes(8));
        return signed.CopyWithPrivateKey(key);
    }

    public Dictionary<string, string?> Settings(string clients = "gateway") => new()
    {
        ["Tls:Cert"] = Cert,
        ["Tls:Key"] = Key,
        ["Tls:Ca"] = Ca,
        ["Tls:Clients"] = clients,
    };

    public void Dispose()
    {
        _authority.Dispose();
        Directory.Delete(_dir, true);
    }
}
