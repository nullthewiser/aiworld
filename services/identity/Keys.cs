using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OpenIddict.Abstractions;
using OpenIddict.EntityFrameworkCore.Models;
using OpenIddict.Validation.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Aiworld.Identity;

/// <summary>
/// API keys: one OpenIddict client per key, owned by a player, with an end date. OpenIddict stores the secret hashed.
/// A token obtained with a key says so, and cannot manage keys.
/// </summary>
static class Keys
{
    public const string Via = "via";
    /// <summary>What the owner allowed, space separated. The game server decides what each name permits.</summary>
    public const string May = "may";
    private const int Limit = 5, MaxDays = 365, MaxScopes = 16;

    public static void MapKeys(this WebApplication app)
    {
        var keys = app.MapGroup("/keys").RequireAuthorization(p => p
            .AddAuthenticationSchemes(OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme)
            .RequireAssertion(c => c.User.GetClaim(Claims.Subject) is not null && c.User.GetClaim(Via) is null));
        keys.MapGet("/", ListAsync);
        keys.MapPost("/", CreateAsync);
        keys.MapDelete("/{id}", DeleteAsync);
    }

    /// <summary>The identity a key's token carries, or nothing when the key has ended.</summary>
    public static async Task<ClaimsPrincipal?> PrincipalAsync(IOpenIddictApplicationManager apps, string clientId, string scheme)
    {
        if (await apps.FindByClientIdAsync(clientId) is not { } app) return null;
        var properties = await apps.GetPropertiesAsync(app);
        if (Read(properties, "owner") is not { } owner || Ends(properties) <= DateTimeOffset.UtcNow) return null;
        var person = People.Person(owner, Read(properties, "ownerName") ?? "Player", scheme);
        person.SetClaim(Via, "key");
        if (Read(properties, "may") is { } may) person.SetClaim(May, may);
        person.SetAccessTokenLifetime(TimeSpan.FromMinutes(10)); // so that removing a key takes effect soon
        return person;
    }

    private static async Task<IResult> ListAsync(ClaimsPrincipal user, DbContext db, IOpenIddictApplicationManager apps)
    {
        var keys = new List<object>();
        foreach (var app in await OwnedAsync(db, user.GetClaim(Claims.Subject)!))
        {
            var properties = await apps.GetPropertiesAsync(app);
            keys.Add(new { id = app.ClientId, name = app.DisplayName, ends = Ends(properties), scopes = Read(properties, "may")?.Split(' ') ?? ["look"] });
        }
        return Results.Json(keys);
    }

    private static async Task<IResult> CreateAsync(NewKey key, ClaimsPrincipal user, DbContext db, IOpenIddictApplicationManager apps)
    {
        var owner = user.GetClaim(Claims.Subject)!;
        if (key.Name is not { Length: >= 1 and <= 40 } || key.Days is < 1 or > MaxDays) return Results.BadRequest(new { message = $"a name of 1-40 letters and 1-{MaxDays} days" });
        if (!Named(key.Scopes)) return Results.BadRequest(new { message = "choose what the key may do" });
        if ((await OwnedAsync(db, owner)).Count >= Limit) return Results.BadRequest(new { message = $"at most {Limit} keys" });
        var secret = "aws_" + Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var ends = DateTimeOffset.UtcNow.AddDays(key.Days);
        var app = new OpenIddictApplicationDescriptor
        {
            ClientId = Prefix(owner) + Convert.ToHexString(RandomNumberGenerator.GetBytes(8)),
            ClientSecret = secret,
            ClientType = ClientTypes.Confidential,
            DisplayName = key.Name,
            Permissions = { Permissions.Endpoints.Token, Permissions.GrantTypes.ClientCredentials },
        };
        app.Properties["owner"] = JsonSerializer.SerializeToElement(owner);
        app.Properties["ownerName"] = JsonSerializer.SerializeToElement(user.GetClaim(Claims.Name));
        app.Properties["ends"] = JsonSerializer.SerializeToElement(ends.ToString("O", CultureInfo.InvariantCulture));
        app.Properties["may"] = JsonSerializer.SerializeToElement(string.Join(' ', key.Scopes!));
        await apps.CreateAsync(app);
        return Results.Json(new { id = app.ClientId, secret, name = key.Name, ends, scopes = key.Scopes });
    }

    private static async Task<IResult> DeleteAsync(string id, ClaimsPrincipal user, IOpenIddictApplicationManager apps)
    {
        if (!id.StartsWith(Prefix(user.GetClaim(Claims.Subject)!), StringComparison.Ordinal) || await apps.FindByClientIdAsync(id) is not { } app) return Results.NotFound();
        await apps.DeleteAsync(app);
        return Results.NoContent();
    }

    // Plain words only, so nothing else can be smuggled into the claim.
    private static bool Named(string[]? scopes) =>
        scopes is { Length: >= 1 and <= MaxScopes } && scopes.All(s => s is { Length: >= 1 and <= 20 } && s.All(char.IsAsciiLetterLower));

    // The owner is part of the id, so one indexed query finds a player's keys.
    private static string Prefix(string owner) => "aw_" + Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(owner)))[..16] + "_";

    private static async Task<List<OpenIddictEntityFrameworkCoreApplication>> OwnedAsync(DbContext db, string owner)
    {
        var prefix = Prefix(owner);
        return await db.Set<OpenIddictEntityFrameworkCoreApplication>().AsNoTracking().Where(a => a.ClientId!.StartsWith(prefix)).ToListAsync();
    }

    private static string? Read(IReadOnlyDictionary<string, JsonElement> properties, string name) =>
        properties.TryGetValue(name, out var value) ? value.GetString() : null;

    private static DateTimeOffset Ends(IReadOnlyDictionary<string, JsonElement> properties) =>
        DateTimeOffset.TryParse(Read(properties, "ends"), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var ends) ? ends : DateTimeOffset.MinValue;

    public sealed record NewKey(string? Name, int Days, string[]? Scopes);
}
