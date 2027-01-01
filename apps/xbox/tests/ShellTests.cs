using System.Xml.Linq;

namespace Creature.Xbox.Tests;

public sealed class ShellTests
{
    // The test runs from tests/bin/<configuration>/<framework>.
    private static XDocument Packaged(string file) => XDocument.Load(Path.Combine(AppContext.BaseDirectory, "../../../..", file));

    [Fact]
    public void TheAppStartsOnItsOwnPackagedPage()
    {
        Assert.Equal("https", Shell.Start.Scheme);
        Assert.Equal(Shell.Host, Shell.Start.Host);
        Assert.Equal("/index.html", Shell.Start.AbsolutePath);
    }

    [Fact]
    public void ThePackagePutsTheWebBuildWhereTheAppLooks()
    {
        var content = Packaged("Creature.Xbox.csproj").Descendants("Content").Select(c => (string?)c.Attribute("Link"));
        Assert.Contains(content, link => link?.StartsWith(Shell.Folder + "\\", StringComparison.Ordinal) == true);
    }

    [Fact]
    public void TheAppAsksOnlyForTheInternet()
    {
        var wanted = Packaged("Package.appxmanifest").Descendants().Where(e => e.Name.LocalName == "Capability").Select(e => (string?)e.Attribute("Name"));
        Assert.Equal(["internetClient"], wanted);
    }
}
