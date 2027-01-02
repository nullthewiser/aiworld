using Grpc.Core;
using Microsoft.Extensions.Caching.Memory;

namespace Aiworld.Gateway.Tests;

public sealed class SessionsTests : IDisposable
{
    private readonly MemoryCache _cache = new(new MemoryCacheOptions());
    private readonly FakeNakama _nakama = new();

    public void Dispose() => _cache.Dispose();

    private static Task<string> Ask(Sessions sessions, FakeNakama nakama, CancellationToken cancel = default) =>
        sessions.TokenAsync("access", nakama, "server-key", DateTime.UtcNow.AddSeconds(15), cancel);

    [Fact]
    public async Task RequestsArrivingTogetherSignInOnce()
    {
        var sessions = new Sessions(_cache);
        _nakama.HoldSignIn = new TaskCompletionSource();
        using var leaving = new CancellationTokenSource();
        var gone = Ask(sessions, _nakama, leaving.Token);
        var first = Ask(sessions, _nakama);
        var second = Ask(sessions, _nakama);
        await leaving.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => gone);
        _nakama.HoldSignIn.SetResult();
        Assert.Equal("session-1", await first);
        Assert.Equal("session-1", await second);
        Assert.Equal("session-1", await Ask(sessions, _nakama));
        Assert.Single(_nakama.SignIns);
    }

    [Fact]
    public async Task ARefusedSignInIsTriedAgain()
    {
        var sessions = new Sessions(_cache);
        _nakama.SignInFails = StatusCode.Internal;
        var refused = await Assert.ThrowsAsync<RpcException>(() => Ask(sessions, _nakama));
        Assert.Equal(StatusCode.Unauthenticated, refused.StatusCode);
        _nakama.SignInFails = null;
        Assert.Equal("session-2", await Ask(sessions, _nakama));
    }
}
