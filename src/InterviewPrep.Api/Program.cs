using System.Text.Json;
using System.Text.Json.Serialization;
using InterviewPrep.Api.Endpoints;
using InterviewPrep.Api.Rewards;
using InterviewPrep.Api.Users;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Matching;
using InterviewPrep.Infrastructure.Content;
using InterviewPrep.Infrastructure.Data;
using InterviewPrep.Infrastructure.Execution;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Default listen address; ASPNETCORE_URLS / --urls override it (never pin it in appsettings.json).
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
    builder.WebHost.UseUrls("http://localhost:5080");

builder.Services.Configure<JsonOptions>(o =>
{
    o.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddSingleton(sp =>
{
    var root = sp.GetRequiredService<IConfiguration>()["Content:Root"] ?? "../../content";
    var env = sp.GetRequiredService<IHostEnvironment>();
    var path = Path.GetFullPath(root, env.ContentRootPath);
    return ContentLoader.Load(path);
});

builder.Services.AddSingleton(sp => new JobMatcher(sp.GetRequiredService<ContentCatalog>().Topics));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<XpBackfillLog>();
builder.Services.AddScoped<XpService>();
builder.Services.AddSingleton<ICodeExecutionService, ProcessCodeExecutionService>();

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<UserClock>();
builder.Services.AddSingleton<ICurrentUser, SignedInUser>();
builder.Services.AddNeonAuthentication();

builder.Services.AddDbContext<AppDbContext>((sp, o) =>
    o.UsePreplumeDatabase(DatabaseConnection.Resolve(sp.GetRequiredService<IConfiguration>().GetConnectionString("Default"))));

var app = builder.Build();

// Fail fast: load and validate content eagerly so bad content stops startup.
_ = app.Services.GetRequiredService<ContentCatalog>();
_ = NeonAuthentication.AuthUrl(app.Configuration);

using (var scope = app.Services.CreateScope())
{
    if (app.Configuration.GetConnectionString("Migrations") is { Length: > 0 } owner)
        await DatabaseSetup.MigrateAsync(DatabaseConnection.Resolve(owner));
    await DatabaseSetup.VerifyAsync(scope.ServiceProvider.GetRequiredService<AppDbContext>());
}

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapClientConfig();

app.MapMatchEndpoints();
app.MapProblemEndpoints();
app.MapCardEndpoints();
app.MapSectionEndpoints();
app.MapTrackEndpoints();
app.MapSettingsEndpoints();
app.MapLessonEndpoints();
app.MapSessionEndpoints();
app.MapProgressEndpoints();
app.MapRewardEndpoints();
app.MapIlEndpoints();

// Unknown API routes must 404 (never fall through to the SPA); everything else is a client route.
app.MapFallback("/api/{**rest}", () => Results.NotFound());
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Run();

public partial class Program;
