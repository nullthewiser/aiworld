// Sign-in server: OpenIddict issues tokens; Microsoft, Google and Facebook are used when configured.
using Aiworld.Identity;
using Aiworld.Platform;
using Microsoft.AspNetCore.HttpOverrides;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
// Console lines carry the request's correlation id.
builder.Logging.AddSimpleConsole(o => o.IncludeScopes = true);
builder.AddMtls();
// Only services holding a certificate we issued can connect, so their forwarded headers are trusted.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});
var options = IdentityOptions.From(builder.Configuration, builder.Environment.IsDevelopment());
builder.Services.AddTokenServer(options);

var app = builder.Build();
app.UseForwardedHeaders();
app.UseCorrelation();
app.UsePathBase("/auth");
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
await app.RegisterGatewayAsync(options);
app.MapLogin(options);
app.MapConnect();
app.MapKeys();
app.MapGet("/health", () => "ok");
app.Run();
