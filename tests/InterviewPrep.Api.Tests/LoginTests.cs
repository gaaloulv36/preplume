using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Org.BouncyCastle.Crypto.Parameters;
using Org.BouncyCastle.Crypto.Signers;
using Org.BouncyCastle.Security;

namespace InterviewPrep.Api.Tests;

/// <summary>The real token checks, with a signing key made for the test in place of Neon's.</summary>
public class LoginTests
{
    private const string Origin = "https://auth.example.com";
    private static readonly Ed25519PrivateKeyParameters Key = new(new SecureRandom());

    private sealed class LoginFactory : ApiFactory
    {
        protected override bool SignInAutomatically => false;

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureServices(services => services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, o =>
            {
                var keys = new OpenIdConnectConfiguration();
                keys.SigningKeys.Add(new JsonWebKey
                {
                    Kty = "OKP", Crv = "Ed25519", Alg = "EdDSA", Kid = "k1", X = Base64UrlEncoder.Encode(Key.GeneratePublicKey().GetEncoded()),
                });
                o.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(keys);
            }));
        }
    }

    private static Dictionary<string, object> Claims(string user = "alice") => new()
    {
        ["sub"] = user, ["iss"] = Origin, ["aud"] = Origin, ["role"] = "authenticated", ["emailVerified"] = true,
        ["iat"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds(), ["exp"] = DateTimeOffset.UtcNow.AddMinutes(15).ToUnixTimeSeconds(),
    };

    private static string Token(Dictionary<string, object> claims, Ed25519PrivateKeyParameters? key = null)
    {
        static string Encode(object o) => Base64UrlEncoder.Encode(JsonSerializer.SerializeToUtf8Bytes(o));
        var content = Encode(new { alg = "EdDSA", kid = "k1" }) + "." + Encode(claims);
        var signer = new Ed25519Signer();
        signer.Init(true, key ?? Key);
        signer.BlockUpdate(Encoding.ASCII.GetBytes(content));
        return content + "." + Base64UrlEncoder.Encode(signer.GenerateSignature());
    }

    private static async Task<HttpStatusCode> Status(HttpClient client, string token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/progress");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return (await client.SendAsync(request)).StatusCode;
    }

    [Test]
    public async Task OnlyAValidTokenOfAConfirmedUser_IsAccepted()
    {
        await using var factory = new LoginFactory();
        using var client = factory.CreateClient();
        Dictionary<string, object> With(string claim, object value) => new(Claims()) { [claim] = value };

        Assert.That(await Status(client, Token(Claims())), Is.EqualTo(HttpStatusCode.OK));
        Assert.That(await Status(client, Token(Claims(), new Ed25519PrivateKeyParameters(new SecureRandom()))), Is.EqualTo(HttpStatusCode.Unauthorized), "other key");
        Assert.That(await Status(client, Token(With("iss", "https://other.example.com"))), Is.EqualTo(HttpStatusCode.Unauthorized), "issuer");
        Assert.That(await Status(client, Token(With("aud", "https://other.example.com"))), Is.EqualTo(HttpStatusCode.Unauthorized), "audience");
        Assert.That(await Status(client, Token(With("exp", DateTimeOffset.UtcNow.AddMinutes(-5).ToUnixTimeSeconds()))), Is.EqualTo(HttpStatusCode.Unauthorized), "expired");
        Assert.That(await Status(client, Token(With("role", "anonymous"))), Is.EqualTo(HttpStatusCode.Forbidden), "anonymous");
        Assert.That(await Status(client, Token(With("emailVerified", false))), Is.EqualTo(HttpStatusCode.Forbidden), "unconfirmed address");
    }

    [Test]
    public async Task EveryApiRoute_NeedsLogin_ExceptHealthAndConfig()
    {
        await using var factory = new LoginFactory();
        using var client = factory.CreateClient();
        var routes = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.TrimStart('/').StartsWith("api/", StringComparison.Ordinal)).ToList();
        Assert.That(routes, Has.Count.GreaterThan(15));

        var open = new List<string>();
        foreach (var route in routes)
        {
            var path = "/" + System.Text.RegularExpressions.Regex.Replace(route.RoutePattern.RawText!.TrimStart('/'), @"\{[^}]*\}", Guid.NewGuid().ToString());
            var method = route.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods[0] ?? "GET";
            using var request = new HttpRequestMessage(new HttpMethod(method), path);
            if (method == "POST") request.Content = JsonContent.Create(new { });
            if ((await client.SendAsync(request)).StatusCode != HttpStatusCode.Unauthorized) open.Add(path);
        }
        Assert.That(open, Is.EquivalentTo(new[] { "/api/health", "/api/config" }));
    }

    [Test]
    public async Task Progress_BelongsToTheUserInTheToken()
    {
        await using var factory = new LoginFactory();
        using var alice = factory.CreateClient();
        using var bob = factory.CreateClient();
        alice.DefaultRequestHeaders.Authorization = new("Bearer", Token(Claims("alice")));
        bob.DefaultRequestHeaders.Authorization = new("Bearer", Token(Claims("bob")));

        Assert.That((await alice.PostAsync("/api/soft-skills/lessons/first-lesson/complete", null)).IsSuccessStatusCode, Is.True);
        Assert.That((await alice.GetFromJsonAsync<JsonElement>("/api/rewards")).GetProperty("totalXp").GetInt32(), Is.EqualTo(25));
        Assert.That((await bob.GetFromJsonAsync<JsonElement>("/api/rewards")).GetProperty("totalXp").GetInt32(), Is.Zero);
    }

    [Test]
    public async Task Config_TellsTheWebAppWhereToSignIn()
    {
        await using var factory = new LoginFactory();
        using var client = factory.CreateClient();
        var config = await client.GetFromJsonAsync<JsonElement>("/api/config");
        Assert.That(config.GetProperty("authUrl").GetString(), Is.EqualTo(Origin + "/neondb/auth"));
    }
}
