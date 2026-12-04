using System.Net;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace InterviewPrep.Api.Tests;

public class DatabaseBootstrapTests
{
    [Test]
    public async Task EnsureSchema_AddsLessonProgressToDatabaseCreatedWithoutIt()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient(); // starts the host, creating the full schema

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Database.ExecuteSqlRaw("DROP TABLE \"LessonProgress\"");
        }

        using (var scope = factory.Services.CreateScope())
            DatabaseBootstrap.EnsureSchema(scope.ServiceProvider.GetRequiredService<AppDbContext>());

        Assert.That((await client.GetAsync("/api/progress")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That((await client.GetAsync("/api/soft-skills/lessons")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That((await client.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null)).IsSuccessStatusCode, Is.True);
    }

    [Test]
    public async Task EnsureSchema_IsIdempotent()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        Assert.DoesNotThrow(() => DatabaseBootstrap.EnsureSchema(db));
        Assert.DoesNotThrow(() => DatabaseBootstrap.EnsureSchema(db));
    }
}
