using System;
using Microsoft.UI.Xaml.Controls;
using Windows.ApplicationModel.Activation;
using Windows.UI.Xaml;

namespace Creature.Xbox;

public sealed partial class App : Application
{
    public App() => InitializeComponent();

    protected override async void OnLaunched(LaunchActivatedEventArgs args)
    {
        var view = new WebView2();
        Window.Current.Content = view;
        Window.Current.Activate();
        await view.EnsureCoreWebView2Async();
        view.CoreWebView2.SetVirtualHostNameToFolderMapping(
            "app.local", "web", Microsoft.Web.WebView2.Core.CoreWebView2HostResourceAccessKind.Allow);
        view.Source = new Uri("https://app.local/index.html");
    }
}
