using System.Net;
using System.Net.Http.Json;
using InterviewPrep.Core.Execution;
using InterviewPrep.Infrastructure.Data;
using InterviewPrep.Infrastructure.Execution;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace InterviewPrep.Api.Tests;

public class DatabaseTests
{
    [Test]
    public async Task Startup_CreatesTheSchemaInAnEmptyDatabase()
    {
        var connectionString = TestPostgres.Rent();
        try
        {
            await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            {
                b.UseEnvironment("Testing");
                b.UseSetting("Auth:Url", "https://auth.example.com/neondb/auth");
                b.UseSetting("Content:Root", ApiFactory.TestContentRoot);
                b.UseSetting("ConnectionStrings:Default", TestPostgres.AsApp(connectionString));
                b.UseSetting("ConnectionStrings:Migrations", connectionString);
            });
            using var client = factory.CreateClient();
            Assert.That((await client.GetAsync("/api/health")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        }
        finally
        {
            TestPostgres.Return(connectionString);
        }
    }

    [Test]
    public async Task Model_HasNoChangesMissingFromTheMigrations()
    {
        await using var factory = new ApiFactory();
        using var scope = factory.Services.CreateScope();
        Assert.That(scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.HasPendingModelChanges(), Is.False);
    }

    [Test]
    public async Task AnswerThatCannotBeSaved_IsNotReportedAsAlreadyAnswered()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var created = await client.PostAsJsonAsync("/api/sessions", new { topicIds = new[] { "csharp-language" } });
        var session = await created.Content.ReadFromJsonAsync<System.Text.Json.JsonElement>();
        await factory.ExecuteAsOwner("ALTER TABLE \"SessionAnswers\" ADD CONSTRAINT \"reject_all\" CHECK (false)");

        // The test server surfaces unhandled errors as exceptions; in production this is a 500.
        Assert.ThrowsAsync<DbUpdateException>(() => client.PostAsJsonAsync(
            $"/api/sessions/{session.GetProperty("id").GetString()}/answers",
            new { cardId = session.GetProperty("questions")[0].GetProperty("cardId").GetString(), answerText = "x", selfScore = 3 }));
    }

    [Test]
    public async Task SubmittedCode_CannotReadTheConnectionStringFromItsEnvironment()
    {
        const string name = "ConnectionStrings__Default";
        var previous = Environment.GetEnvironmentVariable(name);
        Environment.SetEnvironmentVariable(name, "Host=secret.example;Password=hunter2");
        try
        {
            await using var factory = new ApiFactory();
            var executor = factory.Services.GetRequiredService<ICodeExecutionService>();
            var yes = System.Text.Json.JsonDocument.Parse("true").RootElement.Clone();
            var result = await executor.RunAsync(new RunRequest(
                $"public class Solution {{ public bool F() => System.Environment.GetEnvironmentVariable(\"{name}\") is null; }}",
                "F", [new Core.Content.TestCase("t", [], yes, false)], false, TimeoutMs: 30_000), default);
            Assert.That(result.Status, Is.EqualTo(RunStatus.Passed));
        }
        finally
        {
            Environment.SetEnvironmentVariable(name, previous);
        }
    }

    [Test]
    public void Resolve_NeonUrl_IsConverted_AndVerifiesTheServer()
    {
        var b = new NpgsqlConnectionStringBuilder(DatabaseConnection.Resolve(
            "postgresql://app_user:p%40ss%3Aword@ep-x.eu-central-1.aws.neon.tech/preplume?sslmode=require&channel_binding=require"));
        Assert.Multiple(() =>
        {
            Assert.That(b.Host, Is.EqualTo("ep-x.eu-central-1.aws.neon.tech"));
            Assert.That(b.Port, Is.EqualTo(5432));
            Assert.That(b.Database, Is.EqualTo("preplume"));
            Assert.That(b.Username, Is.EqualTo("app_user"));
            Assert.That(b.Password, Is.EqualTo("p@ss:word"));
            Assert.That(b.SslMode, Is.EqualTo(SslMode.VerifyFull));
            Assert.That(b.ChannelBinding, Is.EqualTo(ChannelBinding.Require));
        });
    }

    [Test]
    public void Resolve_RemoteServer_CannotTurnOffTlsVerification() =>
        Assert.That(new NpgsqlConnectionStringBuilder(DatabaseConnection.Resolve("Host=db.example.com;SSL Mode=Disable")).SslMode,
            Is.EqualTo(SslMode.VerifyFull));

    [TestCase(null)]
    [TestCase("  ")]
    [TestCase("Data Source=../../data/interviewprep.db;Nope=hunter2")]
    [TestCase("postgresql://u:hunter2@host/db?mystery=1")]
    [TestCase("postgresql://u:hunter2@host:notaport/db")]
    [TestCase("postgresql://u:hunter2@ep-x-pooler.eu-central-1.aws.neon.tech/db")]
    public void Resolve_MissingOrInvalid_FailsWithHelp_WithoutLeakingTheString(string? configured)
    {
        var ex = Assert.Throws<InvalidOperationException>(() => DatabaseConnection.Resolve(configured));
        Assert.That(ex!.ToString(), Does.Contain("ConnectionStrings:Default").And.Not.Contain("hunter2"));
    }
}
