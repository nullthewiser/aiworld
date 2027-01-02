using System.Net;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Caching.Memory;

namespace Aiworld.Gateway.Tests;

public sealed class SessionStoreTests
{
    private static SessionStore Store() =>
        new(new MemoryDistributedCache(Options.Create(new MemoryDistributedCacheOptions())), TimeProvider.System);

    private static AuthenticationTicket Ticket(DateTimeOffset? expires = null) => new(
        new ClaimsPrincipal(new ClaimsIdentity([new Claim("name", "Ada")], "test")),
        new AuthenticationProperties { ExpiresUtc = expires }, CookieAuthenticationDefaults.AuthenticationScheme);

    [Fact]
    public async Task ATicketIsKeptUntilItIsRemoved()
    {
        var store = Store();
        var key = await store.StoreAsync(Ticket());
        Assert.Equal("Ada", (await store.RetrieveAsync(key))!.Principal.FindFirstValue("name"));
        await store.RemoveAsync(key);
        Assert.Null(await store.RetrieveAsync(key));
    }

    [Fact]
    public async Task TheCookieHoldsAKeyAndNotTheTokens()
    {
        using var host = new Host();
        var token = new string('t', 4000);
        var cookie = host.Cookie("Ada", token);
        Assert.InRange(cookie.Length, 1, 400);
        var browser = host.Browser();
        var reply = await browser.SendAsync(Host.Request(HttpMethod.Post, "/bff/rpc/pet_get", cookie, body: "{}"));
        Assert.Equal(HttpStatusCode.OK, reply.StatusCode);
        Assert.Equal([token], host.Nakama.SignIns);
    }
}
