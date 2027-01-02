using Aiworld.Platform;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

namespace Aiworld.Platform.Tests;

public sealed class CorrelationTests
{
    private static async Task<(DefaultHttpContext Http, string Seen)> Send(string? given)
    {
        var services = new ServiceCollection().AddLogging().BuildServiceProvider();
        var seen = "";
        var app = new ApplicationBuilder(services);
        app.UseCorrelation();
        app.Run(http => { seen = http.Request.Headers[Correlation.Header].ToString(); return Task.CompletedTask; });
        var http = new DefaultHttpContext { RequestServices = services, TraceIdentifier = "made-here" };
        if (given is not null) http.Request.Headers[Correlation.Header] = given;
        await app.Build()(http);
        return (http, seen);
    }

    [Fact]
    public async Task KeepsASafeIdAndPassesItOnAndBack()
    {
        var (http, seen) = await Send("abc-123:x.y_z");
        Assert.Equal("abc-123:x.y_z", seen);
        Assert.Equal("abc-123:x.y_z", http.Response.Headers[Correlation.Header].ToString());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("two words")]
    [InlineData("line\nbreak")]
    public async Task MakesItsOwnWhenThereIsNoneOrItIsUnsafe(string? given)
    {
        var (_, seen) = await Send(given);
        Assert.Equal("made-here", seen);
    }

    [Fact]
    public async Task RefusesOneThatIsTooLong()
    {
        var (_, seen) = await Send(new string('a', 65));
        Assert.Equal("made-here", seen);
    }
}
