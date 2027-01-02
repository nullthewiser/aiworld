// Web front door (backend-for-frontend): the browser holds an HttpOnly cookie, never a token.
using Aiworld.Gateway;
using Aiworld.Platform;

var builder = WebApplication.CreateBuilder(args);
builder.AddTelemetry();
// Console lines carry the request's correlation id.
builder.Logging.AddSimpleConsole(o => o.IncludeScopes = true);
var mtls = builder.AddMtls();
var options = GatewayOptions.From(builder.Configuration, builder.Environment.IsDevelopment());
builder.Services.AddSignIn(options, mtls);
builder.Services.AddBackends(options, mtls);
builder.Services.AddClientMetrics(options, mtls);
builder.Services.AddAdminPortal(options);
builder.Services.AddCompressedFiles();

var app = builder.Build();
app.UseForwardedHeaders();
app.UseCorrelation();
app.Use((http, next) =>
{
    var h = http.Response.Headers;
    h.XContentTypeOptions = "nosniff";
    h.XFrameOptions = "DENY";
    h["Referrer-Policy"] = "no-referrer";
    h["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=(self)";
    if (http.Request.IsHttps && !options.Development) h.StrictTransportSecurity = "max-age=31536000; includeSubDomains";
    return next();
});
app.UseResponseCompression();
app.UseDefaultFiles();
app.UseStaticFiles(Caching.Files());
app.UsePrivateResponses();
app.UseAdminPortal(options);
app.UseRouting();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();
app.MapBff(options);
app.MapClientMetrics(options);
app.MapReverseProxy();
app.MapGet("/health", () => "ok");
app.Run();
