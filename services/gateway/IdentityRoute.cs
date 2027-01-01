namespace Aiworld.Gateway;

/// <summary>Sends calls aimed at the public sign-in address to the identity service directly.</summary>
sealed class IdentityRoute(Uri publicUrl, Uri identity) : DelegatingHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (request.RequestUri is { } uri && uri.Authority == publicUrl.Authority)
        {
            request.Headers.Host = publicUrl.Authority;
            request.Headers.TryAddWithoutValidation("X-Forwarded-Proto", publicUrl.Scheme);
            request.RequestUri = new UriBuilder(uri) { Scheme = identity.Scheme, Host = identity.Host, Port = identity.Port }.Uri;
        }
        return base.SendAsync(request, cancellationToken);
    }
}
