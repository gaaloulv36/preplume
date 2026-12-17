using InterviewPrep.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Time.Testing;
using Npgsql;

namespace InterviewPrep.Api.Tests;

/// <summary>Hosts the API over a test content root (TestContent unless given) and its own PostgreSQL database.</summary>
public class ApiFactory(string? contentRoot = null) : WebApplicationFactory<Program>
{
    /// <summary>The owner's connection, for arranging data and schema that the app itself may not touch.</summary>
    public string OwnerConnectionString { get; } = TestPostgres.Rent();

    /// <summary>The restricted connection the app uses.</summary>
    public string ConnectionString => TestPostgres.AsApp(OwnerConnectionString);

    public FakeTimeProvider Time { get; } = new(new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero));

    public static string TestContentRoot => Path.Combine(AppContext.BaseDirectory, "TestContent");

    /// <summary>A software section, a core section and a coming-soon (mechanical) section, each with cards.</summary>
    public static string TracksContentRoot => Path.Combine(AppContext.BaseDirectory, "TracksContent");

    /// <summary>Most tests are not about login; they act as <see cref="TestUser"/> without a token.</summary>
    protected virtual bool SignInAutomatically => true;

    public HttpClient CreateClientFor(string userId)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add(TestUser.Header, userId);
        return client;
    }

    public async Task ExecuteAsOwner(string sql)
    {
        await using var connection = new NpgsqlConnection(OwnerConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Not Development: user-secrets hold the developer's real database and must never reach a test.
        builder.UseEnvironment("Testing");
        builder.UseSetting("Content:Root", contentRoot ?? TestContentRoot);
        builder.UseSetting("Auth:Url", "https://auth.example.com/neondb/auth");
        builder.UseSetting("ConnectionStrings:Default", ConnectionString);
        builder.UseSetting("ConnectionStrings:Migrations", OwnerConnectionString);
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Time);
            if (!SignInAutomatically) return;
            services.RemoveAll<ICurrentUser>();
            services.AddSingleton<ICurrentUser, TestUser>();
            services.AddAuthorizationBuilder().SetFallbackPolicy(null);
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing) TestPostgres.Return(OwnerConnectionString);
    }
}

/// <summary>The user named in a request header, or <see cref="DefaultId"/>.</summary>
public sealed class TestUser(IHttpContextAccessor http) : ICurrentUser
{
    public const string Header = "X-Test-User";
    public const string DefaultId = "test-user";

    public string Id => http.HttpContext?.Request.Headers[Header].ToString() is { Length: > 0 } id ? id : DefaultId;
}
