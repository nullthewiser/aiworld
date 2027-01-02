using System.Net;
using System.Net.Http.Headers;
using Grpc.Core;

namespace Aiworld.Gateway.Tests;

public sealed class BffTests
{
    private static Uri Path(string path) => new(path, UriKind.Relative);

    [Fact]
    public async Task ASignedInPlayerCallsTheGameWithOneSessionPerSignIn()
    {
        using var host = new Host();
        var browser = host.Browser();
        var cookie = host.Cookie("Ada", "access-1");
        var first = await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie, body: "{}"));
        await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie, body: "{}"));
        Assert.Equal("{\"ok\":true}", await first.Content.ReadAsStringAsync());
        Assert.Equal("no-store", first.Headers.CacheControl!.ToString());
        Assert.Equal(["access-1"], host.Nakama.SignIns);
        Assert.Equal("Bearer session-1", host.Nakama.Calls[1].Authorization);
        Assert.Equal(first.Headers.GetValues("X-Correlation-ID").Single(), host.Nakama.Correlations[0]);
    }

    [Fact]
    public async Task CallsFromElsewhereOrFromNobodyAreRefused()
    {
        using var host = new Host();
        var browser = host.Browser();
        var cookie = host.Cookie("Ada", "access-1");
        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get"))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie, fromPage: false))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/Not-A-Name", cookie))).StatusCode);
        Assert.Empty(host.Nakama.Calls);
    }

    [Theory]
    [InlineData(StatusCode.NotFound, 404, 1)]
    [InlineData(StatusCode.ResourceExhausted, 429, 1)]
    [InlineData(StatusCode.Internal, 500, 1)]
    [InlineData(StatusCode.Unauthenticated, 401, 2)]
    public async Task TheGameServersRefusalsBecomeHttpStatuses(StatusCode code, int status, int signIns)
    {
        using var host = new Host();
        var browser = host.Browser();
        var cookie = host.Cookie("Ada", "access-1");
        host.Nakama.CallFails = code;
        var reply = await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie));
        await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie));
        Assert.Equal(status, (int)reply.StatusCode);
        // A refused session is forgotten, so the next call signs in again.
        Assert.Equal(signIns, host.Nakama.SignIns.Count);
    }

    [Theory]
    [InlineData(StatusCode.Internal, 401)]
    [InlineData(StatusCode.Unavailable, 503)]
    [InlineData(StatusCode.DeadlineExceeded, 504)]
    public async Task AFailedSignInIsOnlyBlamedOnTheCallerWhenTheServerAnswered(StatusCode code, int status)
    {
        using var host = new Host();
        host.Nakama.SignInFails = code;
        var reply = await host.Browser().SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", host.Cookie("Ada", null)));
        Assert.Equal(status, (int)reply.StatusCode);
        Assert.Equal([""], host.Nakama.SignIns);
    }

    [Fact]
    public async Task ScriptsSendTheirOwnToken()
    {
        using var host = new Host();
        var browser = host.Browser();
        var request = Host.Request(HttpMethod.Post, "/api/rpc/pet_get", fromPage: false);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "from-a-key");
        Assert.Equal(HttpStatusCode.OK, (await browser.SendAsync(request)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.SendAsync(Host.Request(HttpMethod.Post, "/api/rpc/pet_get"))).StatusCode);
        Assert.Equal(["from-a-key"], host.Nakama.SignIns);
    }

    [Fact]
    public async Task SigningOutDropsTheSession()
    {
        using var host = new Host();
        var browser = host.Browser();
        var cookie = host.Cookie("Ada", "access-1");
        await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie));
        Assert.Equal(HttpStatusCode.Forbidden, (await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/logout", cookie, fromPage: false))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/logout", cookie))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/logout"))).StatusCode);
        // A copy of the cookie is no use once they have signed out.
        var after = await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie));
        Assert.Equal(HttpStatusCode.Unauthorized, after.StatusCode);
        Assert.Single(host.Nakama.SignIns);
    }

    [Fact]
    public async Task ThePageCanAskWhoIsSignedInAndStartSigningIn()
    {
        using var host = new Host();
        var browser = host.Browser();
        var nobody = await browser.GetStringAsync(Path("/bff/user"));
        Assert.Contains("\"signedIn\":false", nobody, StringComparison.Ordinal);
        var ada = await browser.SendAsync(Host.Request(HttpMethod.Get, "/bff/user", host.Cookie("Ada", null)));
        Assert.Contains("\"name\":\"Ada\"", await ada.Content.ReadAsStringAsync(), StringComparison.Ordinal);
        var login = await browser.GetAsync(Path("/bff/login"));
        Assert.StartsWith("http://localhost:8080/auth/connect/authorize", login.Headers.Location!.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ASignedInPlayerManagesKeysThroughTheGateway()
    {
        using var host = new Host();
        var browser = host.Browser();
        var cookie = host.Cookie("Ada", "access-1");
        await browser.SendAsync(Host.Request(HttpMethod.Get, "/bff/keys", cookie));
        await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/keys", cookie, body: "{\"name\":\"k\"}"));
        host.Identity.Status = HttpStatusCode.NoContent;
        var removed = await browser.SendAsync(Host.Request(HttpMethod.Delete, "/bff/keys/aw_1", cookie));
        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await browser.SendAsync(Host.Request(HttpMethod.Get, "/bff/keys", cookie, fromPage: false))).StatusCode);
        Assert.Equal(
            [(HttpMethod.Get, "/keys", "access-1", null), (HttpMethod.Post, "/keys", "access-1", "{\"name\":\"k\"}"), (HttpMethod.Delete, "/keys/aw_1", "access-1", null)],
            host.Identity.Calls);
    }
}
