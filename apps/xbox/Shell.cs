using System;

namespace Creature.Xbox;

/// <summary>Where the packaged web app lives. Plain .NET, so it is tested without Windows.</summary>
public static class Shell
{
    /// <summary>A made-up host name that only exists inside the app's own web view.</summary>
    public const string Host = "app.local";

    /// <summary>The folder in the package that holds the built web app.</summary>
    public const string Folder = "web";

    public static Uri Start { get; } = new($"https://{Host}/index.html");
}
