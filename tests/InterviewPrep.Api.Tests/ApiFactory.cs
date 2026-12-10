using InterviewPrep.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Time.Testing;

namespace InterviewPrep.Api.Tests;

/// <summary>Hosts the API over a test content root (TestContent unless given) and a private in-memory database.</summary>
public class ApiFactory(string? contentRoot = null) : WebApplicationFactory<Program>
{
    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    public SqliteConnection Connection => _connection;

    public FakeTimeProvider Time { get; } = new(new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero));

    public static string TestContentRoot => Path.Combine(AppContext.BaseDirectory, "TestContent");

    /// <summary>A software section, a core section and a coming-soon (mechanical) section, each with cards.</summary>
    public static string TracksContentRoot => Path.Combine(AppContext.BaseDirectory, "TracksContent");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Content:Root", contentRoot ?? TestContentRoot);
        builder.UseSetting("ConnectionStrings:Default", "Data Source=:memory:");
        _connection.Open();
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.RemoveAll<AppDbContext>();
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Time);
            services.AddDbContext<AppDbContext>(o => o.UseSqlite(_connection));
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing) _connection.Dispose();
    }
}
