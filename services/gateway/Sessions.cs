using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Grpc.Core;
using Microsoft.Extensions.Caching.Memory;
using Nakama.Protobuf;
using NakamaApi = Nakama.Protobuf.Nakama;

namespace Aiworld.Gateway;

/// <summary>
/// Game server sessions, kept briefly so the identity service is asked once per player and not once per request.
/// The key is a hash of the access token; the short lifetime bounds how long a withdrawn sign-in keeps working.
/// </summary>
sealed class Sessions(IMemoryCache cache)
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);

    // A new player's page asks for several things at once. Signing in twice at the same moment makes the game
    // server refuse one of them, so everyone waiting on one access token shares one sign-in.
    private readonly ConcurrentDictionary<string, Lazy<Task<string>>> _signing = new();

    public Task<string> TokenAsync(string accessToken, NakamaApi.NakamaClient nakama, string serverKey, DateTime deadline, CancellationToken cancel)
    {
        var key = Key(accessToken);
        if (cache.Get<string>(key) is { } token) return Task.FromResult(token);
        // Only the one that gets stored is ever started.
        var shared = _signing.GetOrAdd(key, new Lazy<Task<string>>(() => SignInAndKeepAsync(key, accessToken, nakama, serverKey, deadline)));
        // A caller who gives up stops waiting; the others still get their answer.
        return shared.Value.WaitAsync(cancel);
    }

    private async Task<string> SignInAndKeepAsync(string key, string accessToken, NakamaApi.NakamaClient nakama, string serverKey, DateTime deadline)
    {
        try
        {
            var login = new AuthenticateCustomRequest { Create = true, Account = new AccountCustom { Id = "set-by-server" } };
            login.Account.Vars.Add("token", accessToken);
            var basic = Convert.ToBase64String(Encoding.UTF8.GetBytes(serverKey + ":"));
            var session = await SignInAsync(nakama, login, new Metadata { { "authorization", "Basic " + basic } }, deadline, CancellationToken.None);
            cache.Set(key, session.Token, Lifetime);
            return session.Token;
        }
        finally
        {
            _signing.TryRemove(key, out var _);
        }
    }

    // The game server reports a refused token as its own failure; to the caller it is simply not signed in.
    private static async Task<Session> SignInAsync(NakamaApi.NakamaClient nakama, AuthenticateCustomRequest login, Metadata headers, DateTime deadline, CancellationToken cancel)
    {
        try
        {
            return await nakama.AuthenticateCustomAsync(login, headers, deadline, cancel);
        }
        catch (RpcException e) when (e.StatusCode is not (StatusCode.Unavailable or StatusCode.DeadlineExceeded))
        {
            throw new RpcException(new Status(StatusCode.Unauthenticated, "sign-in was not accepted"));
        }
    }

    public void Forget(string accessToken) => cache.Remove(Key(accessToken));

    private static string Key(string accessToken) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(accessToken)));
}
