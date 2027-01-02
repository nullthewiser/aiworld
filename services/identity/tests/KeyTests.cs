using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using OpenIddict.Abstractions;

namespace Aiworld.Identity.Tests;

public sealed class KeyTests
{
    private static async Task<(HttpClient, string)> Person(Host host, string name)
    {
        var browser = await Host.SignedIn(host, name);
        return (browser, await Host.AccessToken(browser));
    }

    private static Task<HttpResponseMessage> Create(HttpClient client, string token, string? name, int days, params string[] scopes) =>
        client.SendAsync(Host.Bearer(HttpMethod.Post, "/auth/keys", token, JsonContent.Create(new { name, days, scopes })));

    private static Task<HttpResponseMessage> Delete(HttpClient client, string token, string id) =>
        client.SendAsync(Host.Bearer(HttpMethod.Delete, "/auth/keys/" + id, token));

    [Fact]
    public async Task AKeyActsForItsOwnerButCannotManageKeys()
    {
        using var host = new Host();
        var (browser, token) = await Person(host, "Keyholder");
        var made = await Host.Json(await Create(browser, token, "script", 30, "look", "care"));
        var (id, secret) = (made.GetProperty("id").GetString()!, made.GetProperty("secret").GetString()!);
        Assert.StartsWith("aws_", secret, StringComparison.Ordinal);

        var listed = await Host.Json(await browser.SendAsync(Host.Bearer(HttpMethod.Get, "/auth/keys", token)));
        Assert.Equal("script", listed.EnumerateArray().Single().GetProperty("name").GetString());

        var script = host.Browser();
        var reply = await Host.Json(await Host.Token(script, ("grant_type", "client_credentials"), ("client_id", id), ("client_secret", secret)));
        var keyToken = reply.GetProperty("access_token").GetString()!;
        var me = await Host.Json(await script.SendAsync(Host.Bearer(HttpMethod.Get, "/auth/connect/userinfo", keyToken)));
        Assert.Equal(("dev:keyholder", "key", "look care"), (me.GetProperty("sub").GetString(), me.GetProperty("via").GetString(), me.GetProperty("may").GetString()));
        Assert.Equal(HttpStatusCode.Forbidden, (await Create(script, keyToken, "more", 1, "look")).StatusCode);

        var (other, theirs) = await Person(host, "Other");
        Assert.Equal(HttpStatusCode.NotFound, (await Delete(other, theirs, id)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Delete(browser, token, id + "0")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await Delete(browser, token, id)).StatusCode);
    }

    [Fact]
    public async Task ManagingKeysNeedsSomeoneSignedIn()
    {
        using var host = new Host();
        var reply = await host.Browser().GetAsync(new Uri("/auth/keys", UriKind.Relative));
        Assert.Equal(HttpStatusCode.Unauthorized, reply.StatusCode);
    }

    [Theory]
    [InlineData(null, 1)]
    [InlineData("", 1)]
    [InlineData("a name that is much too long to be kept by us", 1)]
    [InlineData("ok", 0)]
    [InlineData("ok", 366)]
    public async Task ABadRequestMakesNoKey(string? name, int days)
    {
        using var host = new Host();
        var (browser, token) = await Person(host, "Careless");
        Assert.Equal(HttpStatusCode.BadRequest, (await Create(browser, token, name, days, "look")).StatusCode);
    }

    [Theory]
    [InlineData]
    [InlineData("")]
    [InlineData("look care")]
    [InlineData("Everything")]
    public async Task AKeyMustSayPlainlyWhatItMayDo(params string[] scopes)
    {
        using var host = new Host();
        var (browser, token) = await Person(host, "Vague");
        Assert.Equal(HttpStatusCode.BadRequest, (await Create(browser, token, "k", 1, scopes)).StatusCode);
    }

    [Fact]
    public async Task APlayerHasAtMostFiveKeys()
    {
        using var host = new Host();
        var (browser, token) = await Person(host, "Collector");
        for (var i = 0; i < 5; i++) Assert.Equal(HttpStatusCode.OK, (await Create(browser, token, "k" + i, 1, "look")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Create(browser, token, "k5", 1, "look")).StatusCode);
    }

    [Theory]
    [InlineData("missing", null, null)]
    [InlineData("no-owner", null, "2999-01-01T00:00:00Z")]
    [InlineData("ended", "dev:x", "2000-01-01T00:00:00Z")]
    [InlineData("undated", "dev:x", null)]
    [InlineData("nameless", "dev:x", "2999-01-01T00:00:00Z")]
    public async Task OnlyAKeyWithAnOwnerAndTimeLeftIsAnyone(string id, string? owner, string? ends)
    {
        using var host = new Host();
        await using var scope = host.Services.CreateAsyncScope();
        var apps = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
        if (id != "missing")
        {
            var key = new OpenIddictApplicationDescriptor { ClientId = "test-" + id, ClientType = OpenIddictConstants.ClientTypes.Public };
            if (owner is not null) key.Properties["owner"] = JsonSerializer.SerializeToElement(owner);
            if (ends is not null) key.Properties["ends"] = JsonSerializer.SerializeToElement(ends);
            await apps.CreateAsync(key);
        }
        var person = await Keys.PrincipalAsync(apps, "test-" + id, "test");
        Assert.Equal(id == "nameless" ? "Player" : null, person?.GetClaim(OpenIddictConstants.Claims.Name));
    }

    [Fact]
    public async Task AKeyThatHasEndedGetsNoToken()
    {
        using var host = new Host();
        var client = host.Browser();
        await using var scope = host.Services.CreateAsyncScope();
        var apps = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
        await apps.CreateAsync(new OpenIddictApplicationDescriptor
        {
            ClientId = "old",
            ClientSecret = "old-secret",
            ClientType = OpenIddictConstants.ClientTypes.Confidential,
            Permissions = { OpenIddictConstants.Permissions.Endpoints.Token, OpenIddictConstants.Permissions.GrantTypes.ClientCredentials },
        });
        var reply = await Host.Token(client, ("grant_type", "client_credentials"), ("client_id", "old"), ("client_secret", "old-secret"));
        Assert.False(reply.IsSuccessStatusCode);
    }

    [Fact]
    public async Task AKeyMadeBeforePermissionsCouldBeChosenIsListedAsLookOnly()
    {
        using var host = new Host();
        var (browser, token) = await Person(host, "Early");
        var id = (await Host.Json(await Create(browser, token, "old", 1, "care"))).GetProperty("id").GetString()!;
        await using (var scope = host.Services.CreateAsyncScope())
        {
            var apps = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
            var app = (await apps.FindByClientIdAsync(id))!;
            var kept = new OpenIddictApplicationDescriptor();
            await apps.PopulateAsync(kept, app);
            kept.Properties.Remove("may");
            await apps.PopulateAsync(app, kept);
            await apps.UpdateAsync(app);
        }
        var listed = await Host.Json(await browser.SendAsync(Host.Bearer(HttpMethod.Get, "/auth/keys", token)));
        Assert.Equal("look", Assert.Single(listed[0].GetProperty("scopes").EnumerateArray()).GetString());
    }
}
