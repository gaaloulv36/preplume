using System.Net;
using System.Net.Http.Json;
using InterviewPrep.Api.Endpoints;

namespace InterviewPrep.Api.Tests;

public class SettingsTests
{
    private static async Task<string?> Field(HttpClient c) => (await c.GetFromJsonAsync<SettingsDto>("/api/settings"))!.FieldId;
    private static Task<HttpResponseMessage> Choose(HttpClient c, string? id) => c.PutAsJsonAsync("/api/settings", new { fieldId = id });

    [Test]
    public async Task Field_IsUnsetForANewUser_ThenSavedAndChangedPerUser()
    {
        await using var factory = new ApiFactory(ApiFactory.TracksContentRoot);
        using var alice = factory.CreateClientFor("alice");
        using var bob = factory.CreateClientFor("bob");

        // Using the app must not choose a field on the user's behalf.
        await alice.GetAsync("/api/tracks");
        await alice.GetAsync("/api/rewards");
        Assert.That(await Field(alice), Is.Null);

        Assert.That((await Choose(alice, "software")).StatusCode, Is.EqualTo(HttpStatusCode.OK));
        Assert.That((await Choose(alice, "software")).StatusCode, Is.EqualTo(HttpStatusCode.OK)); // again: an update
        Assert.That(await Field(alice), Is.EqualTo("software"));
        Assert.That(await Field(bob), Is.Null);
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("nope")]
    [TestCase("mechanical")] // coming soon
    public async Task AFieldThatCannotBeUsed_IsRefused_AndNothingIsSaved(string? id)
    {
        await using var factory = new ApiFactory(ApiFactory.TracksContentRoot);
        using var client = factory.CreateClient();
        Assert.That((await Choose(client, id)).StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
        Assert.That(await Field(client), Is.Null);
    }
}
