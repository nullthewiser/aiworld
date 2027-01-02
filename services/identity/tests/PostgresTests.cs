using System.Net;
using System.Net.Http.Json;
using Testcontainers.PostgreSql;

namespace Aiworld.Identity.Tests;

/// <summary>The same flows against a real PostgreSQL, started by the test and thrown away after it. Needs Docker.</summary>
[Trait("Needs", "Docker")]
public sealed class PostgresTests : IAsyncLifetime
{
    private readonly PostgreSqlContainer _database = new PostgreSqlBuilder("postgres:16-alpine").Build();

    private static readonly string[] Look = ["look"];

    public Task InitializeAsync() => _database.StartAsync();

    public Task DisposeAsync() => _database.DisposeAsync().AsTask();

    [Fact]
    public async Task AKeyIsStoredListedAndRemoved()
    {
        using var host = new Host { Settings = { ["ConnectionStrings:Identity"] = _database.GetConnectionString() } };
        var browser = await Host.SignedIn(host, "Durable");
        var token = await Host.AccessToken(browser);
        var made = await Host.Json(await browser.SendAsync(Host.Bearer(HttpMethod.Post, "/auth/keys", token, JsonContent.Create(new { name = "script", days = 1, scopes = Look }))));
        var id = made.GetProperty("id").GetString();

        var removed = await browser.SendAsync(Host.Bearer(HttpMethod.Delete, "/auth/keys/" + id, token));
        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        var left = await Host.Json(await browser.SendAsync(Host.Bearer(HttpMethod.Get, "/auth/keys", token)));
        Assert.Empty(left.EnumerateArray());
    }
}
