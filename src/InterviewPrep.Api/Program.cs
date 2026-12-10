using System.Text.Json;
using System.Text.Json.Serialization;
using InterviewPrep.Api.Endpoints;
using InterviewPrep.Api.Rewards;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Matching;
using InterviewPrep.Infrastructure.Content;
using InterviewPrep.Infrastructure.Data;
using InterviewPrep.Infrastructure.Execution;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.Data.Sqlite;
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
builder.Services.AddScoped<XpService>();
builder.Services.AddSingleton<ICodeExecutionService, ProcessCodeExecutionService>();

builder.Services.AddDbContext<AppDbContext>((sp, o) =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var env = sp.GetRequiredService<IHostEnvironment>();
    var connectionString = config.GetConnectionString("Default") ?? "Data Source=../../data/interviewprep.db";
    var csb = new SqliteConnectionStringBuilder(connectionString);
    if (!string.IsNullOrEmpty(csb.DataSource) && csb.DataSource != ":memory:" && !csb.DataSource.StartsWith("file:"))
    {
        csb.DataSource = Path.GetFullPath(csb.DataSource, env.ContentRootPath);
        Directory.CreateDirectory(Path.GetDirectoryName(csb.DataSource)!);
    }
    o.UseSqlite(csb.ToString());
});

var app = builder.Build();

// Fail fast: load and validate content eagerly so bad content stops startup.
_ = app.Services.GetRequiredService<ContentCatalog>();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    // Keep one connection open so a private ":memory:" database survives between schema setup and backfill.
    await db.Database.OpenConnectionAsync();
    DatabaseBootstrap.EnsureSchema(db);
    await scope.ServiceProvider.GetRequiredService<XpService>().BackfillAsync(CancellationToken.None);
}

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));

app.MapMatchEndpoints();
app.MapProblemEndpoints();
app.MapCardEndpoints();
app.MapSectionEndpoints();
app.MapTrackEndpoints();
app.MapLessonEndpoints();
app.MapSessionEndpoints();
app.MapProgressEndpoints();
app.MapRewardEndpoints();
app.MapIlEndpoints();

// Unknown API routes must 404 (never fall through to the SPA); everything else is a client route.
app.MapFallback("/api/{**rest}", () => Results.NotFound());
app.MapFallbackToFile("index.html");

app.Run();

public partial class Program;
