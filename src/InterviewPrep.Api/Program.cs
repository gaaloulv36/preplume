using System.Text.Json;
using System.Text.Json.Serialization;
using InterviewPrep.Core.Content;
using InterviewPrep.Infrastructure.Content;
using Microsoft.AspNetCore.Http.Json;

var builder = WebApplication.CreateBuilder(args);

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

var app = builder.Build();

// Fail fast: load and validate content eagerly so bad content stops startup.
_ = app.Services.GetRequiredService<ContentCatalog>();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));

app.Run();

public partial class Program;
