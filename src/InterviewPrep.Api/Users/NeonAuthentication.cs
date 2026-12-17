using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace InterviewPrep.Api.Users;

/// <summary>Accepts the short-lived tokens Neon Auth issues to signed-in users. Every endpoint needs one unless it opts out.</summary>
public static class NeonAuthentication
{
    public const string UrlSetting = "Auth:Url";

    public static IServiceCollection AddNeonAuthentication(this IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme).Configure<IConfiguration>((o, config) =>
        {
            var url = AuthUrl(config);
            var origin = url.GetLeftPart(UriPartial.Authority);
            o.MapInboundClaims = false;
            o.ConfigurationManager = new ConfigurationManager<OpenIdConnectConfiguration>(
                url.AbsoluteUri.TrimEnd('/') + "/.well-known/jwks.json", new JwksRetriever(),
                new HttpDocumentRetriever { RequireHttps = true });
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = origin,
                ValidAudience = origin,
                ValidAlgorithms = [Ed25519CryptoProvider.Algorithm],
                NameClaimType = "sub",
                ClockSkew = TimeSpan.FromSeconds(30),
                CryptoProviderFactory = new CryptoProviderFactory { CustomCryptoProvider = new Ed25519CryptoProvider() },
            };
        });

        // Neon Auth also issues "anonymous" tokens, and tokens for addresses nobody has confirmed. Neither is a user here.
        services.AddAuthorizationBuilder().SetFallbackPolicy(new AuthorizationPolicyBuilder()
            .RequireAuthenticatedUser()
            .RequireClaim("sub")
            .RequireClaim("role", "authenticated")
            .RequireClaim("emailVerified", "true", "True")
            .Build());
        return services;
    }

    /// <summary>Public settings the web app needs before anyone has signed in.</summary>
    public static void MapClientConfig(this IEndpointRouteBuilder app) =>
        app.MapGet("/api/config", (IConfiguration config) => Results.Ok(new { authUrl = AuthUrl(config).AbsoluteUri.TrimEnd('/') }))
            .AllowAnonymous();

    /// <summary>There is deliberately no fallback without login: a missing setting must not open the API.</summary>
    public static Uri AuthUrl(IConfiguration config) =>
        Uri.TryCreate(config[UrlSetting], UriKind.Absolute, out var url) && url.Scheme == Uri.UriSchemeHttps
            ? url
            : throw new InvalidOperationException(
                $"Set {UrlSetting} to your Neon Auth URL (https://...); see the Login section of docs/development.md.");

    /// <summary>Neon Auth publishes only its keys, not a full OpenID configuration.</summary>
    private sealed class JwksRetriever : IConfigurationRetriever<OpenIdConnectConfiguration>
    {
        public async Task<OpenIdConnectConfiguration> GetConfigurationAsync(string address, IDocumentRetriever retriever, CancellationToken cancel)
        {
            var configuration = new OpenIdConnectConfiguration();
            foreach (var key in new JsonWebKeySet(await retriever.GetDocumentAsync(address, cancel)).Keys)
                configuration.SigningKeys.Add(key);
            return configuration;
        }
    }
}
