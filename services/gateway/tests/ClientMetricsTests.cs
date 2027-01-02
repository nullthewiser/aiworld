using System.Net;
using System.Net.Http.Headers;

namespace Aiworld.Gateway.Tests;

public sealed class ClientMetricsTests
{
    private sealed class Collector : HttpMessageHandler
    {
        public List<(Uri Url, string Body)> Calls { get; } = [];
        public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;
        public bool Down { get; set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            if (Down) throw new HttpRequestException("down");
            Calls.Add((request.RequestUri!, await request.Content!.ReadAsStringAsync(cancellationToken)));
            return new HttpResponseMessage(Status);
        }
    }

    private static Host With(Collector collector, string? endpoint = "http://collector:4318/")
    {
        var host = new Host { Replace = services => services.AddHttpClient("telemetry").ConfigurePrimaryHttpMessageHandler(() => collector) };
        if (endpoint is not null) host.Settings["ClientTelemetry:Endpoint"] = endpoint;
        return host;
    }

    private static HttpRequestMessage Post(string? cookie, string body = "{\"a\":1}", string type = "application/json", bool fromPage = true, string signal = "metrics")
    {
        var request = Host.Request(HttpMethod.Post, "/bff/telemetry/" + signal, cookie, fromPage, body);
        request.Content!.Headers.ContentType = new MediaTypeHeaderValue(type);
        return request;
    }

    [Fact]
    public async Task ASignedInPlayersNumbersReachTheCollector()
    {
        var collector = new Collector();
        using var host = With(collector);
        var reply = await host.Browser().SendAsync(Post(host.Cookie("Ada", "a")));
        Assert.Equal(HttpStatusCode.OK, reply.StatusCode);
        Assert.Equal((new Uri("http://collector:4318/v1/metrics"), "{\"a\":1}"), Assert.Single(collector.Calls));
        await host.Browser().SendAsync(Post(host.Cookie("Ada", "a"), signal: "logs"));
        Assert.Equal(new Uri("http://collector:4318/v1/logs"), collector.Calls[1].Url);
        Assert.Equal(HttpStatusCode.NotFound, (await host.Browser().SendAsync(Post(host.Cookie("Ada", "a"), signal: "traces"))).StatusCode);
    }

    [Fact]
    public async Task StrangersOtherSitesOtherKindsAndHugeBodiesAreRefused()
    {
        var collector = new Collector();
        using var host = With(collector);
        var browser = host.Browser();
        var cookie = host.Cookie("Ada", "a");
        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.SendAsync(Post(null))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await browser.SendAsync(Post(cookie, fromPage: false))).StatusCode);
        Assert.Equal(HttpStatusCode.UnsupportedMediaType, (await browser.SendAsync(Post(cookie, type: "text/plain"))).StatusCode);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, (await browser.SendAsync(Post(cookie, new string('1', (256 * 1024) + 1)))).StatusCode);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, (await browser.SendAsync(Post(cookie, ""))).StatusCode);
        Assert.Empty(collector.Calls);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task WithoutACollectorTheNumbersAreDropped(string? endpoint)
    {
        var collector = new Collector();
        using var host = With(collector, endpoint);
        Assert.Equal(HttpStatusCode.OK, (await host.Browser().SendAsync(Post(host.Cookie("Ada", "a")))).StatusCode);
        Assert.Empty(collector.Calls);
    }

    [Fact]
    public async Task TheServicesOwnCollectorIsUsedOverMutualTlsWhenNoOtherIsNamed()
    {
        using var certificates = new Aiworld.Testing.Certificates();
        var collector = new Collector();
        using var host = With(collector, endpoint: null);
        host.Settings["OTEL_EXPORTER_OTLP_ENDPOINT"] = "https://otel:4318";
        host.Settings["Tls:Cert"] = certificates.Cert;
        host.Settings["Tls:Key"] = certificates.Key;
        host.Settings["Tls:Ca"] = certificates.Ca;
        Assert.Equal(HttpStatusCode.OK, (await host.Browser().SendAsync(Post(host.Cookie("Ada", "a")))).StatusCode);
        Assert.Equal(new Uri("https://otel:4318/v1/metrics"), Assert.Single(collector.Calls).Url);
    }

    [Theory]
    [InlineData(HttpStatusCode.InternalServerError, false)]
    [InlineData(HttpStatusCode.OK, true)]
    public async Task ACollectorThatFailsIsReported(HttpStatusCode status, bool down)
    {
        var collector = new Collector { Status = status, Down = down };
        using var host = With(collector);
        Assert.Equal(HttpStatusCode.BadGateway, (await host.Browser().SendAsync(Post(host.Cookie("Ada", "a")))).StatusCode);
    }
}
