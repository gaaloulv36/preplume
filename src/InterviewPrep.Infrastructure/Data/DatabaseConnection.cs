using System.Net;
using Npgsql;

namespace InterviewPrep.Infrastructure.Data;

/// <summary>Turns the configured connection string into one Npgsql can use. Error messages never include its contents.</summary>
public static class DatabaseConnection
{
    private const string Help =
        "Set ConnectionStrings:Default to your Neon (PostgreSQL) connection string. " +
        "Locally, use .NET user-secrets; see the Database section of docs/development.md.";

    /// <summary>
    /// Accepts key=value strings and the postgresql:// URLs shown in the Neon console. Remote servers always get
    /// <see cref="SslMode.VerifyFull"/>: "require" alone encrypts without checking who is on the other end.
    /// </summary>
    public static string Resolve(string? configured)
    {
        if (string.IsNullOrWhiteSpace(configured))
            throw new InvalidOperationException("No database is configured. " + Help);

        var text = configured.Trim();
        NpgsqlConnectionStringBuilder builder;
        try
        {
            builder = text.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase)
                   || text.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase)
                ? FromUrl(new Uri(text))
                : new NpgsqlConnectionStringBuilder(text);
        }
        catch (Exception ex) when (ex is ArgumentException or FormatException or KeyNotFoundException)
        {
            // Deliberately no inner exception: parser messages can quote parts of the string.
            throw new InvalidOperationException("The database connection string is not valid. " + Help);
        }

        if (string.IsNullOrWhiteSpace(builder.Host))
            throw new InvalidOperationException("The database connection string has no host. " + Help);
        // A transaction-mode pooler shares sessions between requests, so one user's identity could reach another's queries.
        if (builder.Host.Contains("-pooler.", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Use Neon's direct connection string, with connection pooling off. " + Help);
        if (!IsLocal(builder.Host)) builder.SslMode = SslMode.VerifyFull;
        return builder.ConnectionString;
    }

    private static NpgsqlConnectionStringBuilder FromUrl(Uri url)
    {
        var credentials = url.UserInfo.Split(':', 2);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = url.Host,
            Port = url.Port > 0 ? url.Port : 5432,
            Database = Uri.UnescapeDataString(url.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(credentials[0]),
        };
        if (credentials.Length == 2) builder.Password = Uri.UnescapeDataString(credentials[1]);

        foreach (var pair in url.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = pair.Split('=', 2);
            var value = parts.Length == 2 ? Uri.UnescapeDataString(parts[1]) : "";
            switch (parts[0].ToLowerInvariant())
            {
                case "sslmode": builder.SslMode = Enum.Parse<SslMode>(value.Replace("-", ""), ignoreCase: true); break;
                case "channel_binding": builder.ChannelBinding = Enum.Parse<ChannelBinding>(value, ignoreCase: true); break;
                case "options": builder.Options = value; break;
                default: throw new FormatException("Unsupported URL parameter.");
            }
        }
        return builder;
    }

    private static bool IsLocal(string host) =>
        host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
        || (IPAddress.TryParse(host, out var ip) && IPAddress.IsLoopback(ip));
}
