using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using InterviewPrep.Infrastructure.Data;
using Npgsql;

namespace InterviewPrep.Api.Tests;

/// <summary>
/// Real PostgreSQL for the tests. Uses the server in PREPLUME_TEST_PG when set (its user must be allowed to create
/// databases); otherwise starts a throwaway server from a local PostgreSQL installation and deletes it afterwards.
/// </summary>
[SetUpFixture]
public class TestPostgres
{
    private static readonly Lazy<string> Server = new(() =>
    {
        var server = Start();
        Execute(new NpgsqlConnectionStringBuilder(server) { Database = "postgres" }.ConnectionString,
            $"""
            DO $$ BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'preplume_app') THEN CREATE ROLE preplume_app NOLOGIN; END IF;
            END $$;
            CREATE ROLE "{AppLogin}" LOGIN PASSWORD '{AppPassword}' IN ROLE preplume_app;
            """);
        return server;
    });
    private static readonly ConcurrentBag<string> Free = [];
    private static readonly ConcurrentBag<string> Created = [];
    private static readonly string AppLogin = "preplume_test_" + Guid.NewGuid().ToString("N");
    private static readonly string AppPassword = Guid.NewGuid().ToString("N");
    private static string? _dataDir;
    private static string? _binDir;

    /// <summary>
    /// Hands out an empty database (no tables: the API migrates it at startup). Databases are reused because creating
    /// and dropping one per test takes over a second on Windows.
    /// </summary>
    public static string Rent()
    {
        if (Free.TryTake(out var reused)) return reused;
        var name = "preplume_test_" + Guid.NewGuid().ToString("N");
        Execute(For("postgres"), $"CREATE DATABASE \"{name}\"");
        Created.Add(name);
        return For(name);
    }

    /// <summary>The same database through a restricted login, as the running app uses it.</summary>
    public static string AsApp(string connectionString) =>
        new NpgsqlConnectionStringBuilder(connectionString) { Username = AppLogin, Password = AppPassword }.ConnectionString;

    /// <summary>Wipes everything in the database, including schema changes a test made, and makes it available again.</summary>
    public static void Return(string connectionString)
    {
        Execute(connectionString, "DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
        Free.Add(connectionString);
    }

    [OneTimeTearDown]
    public void Stop()
    {
        NpgsqlConnection.ClearAllPools();
        if (_dataDir is null)
        {
            foreach (var name in Created) Execute(For("postgres"), $"DROP DATABASE IF EXISTS \"{name}\" WITH (FORCE)");
            if (Server.IsValueCreated) Execute(For("postgres"), $"DROP ROLE IF EXISTS \"{AppLogin}\"");
            return;
        }
        Run("pg_ctl", "stop", "-D", _dataDir, "-m", "immediate", "-w");
        Directory.Delete(_dataDir, recursive: true);
    }

    private static string For(string database) =>
        new NpgsqlConnectionStringBuilder(Server.Value) { Database = database }.ConnectionString;

    private static void Execute(string connectionString, string sql)
    {
        using var connection = new NpgsqlConnection(connectionString);
        connection.Open();
        using var command = new NpgsqlCommand(sql, connection);
        command.ExecuteNonQuery();
    }

    private static string Start()
    {
        if (Environment.GetEnvironmentVariable("PREPLUME_TEST_PG") is { Length: > 0 } configured)
            return DatabaseConnection.Resolve(configured);

        _binDir = FindBinaries() ?? throw new InvalidOperationException(
            "The API tests need PostgreSQL 13 or newer: install it, or set PREPLUME_TEST_PG to a disposable server.");
        var dataDir = Path.Combine(Path.GetTempPath(), "preplume-pg-" + Guid.NewGuid().ToString("N"));
        var port = FreePort();
        Run("initdb", "-D", dataDir, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--no-sync");
        _dataDir = dataDir;
        // Loopback only; durability is off because the data is disposable.
        Run("pg_ctl", "start", "-D", dataDir, "-w", "-l", Path.Combine(dataDir, "server.log"),
            "-o", $"-p {port} -c listen_addresses=127.0.0.1 -c unix_socket_directories= -c fsync=off -c full_page_writes=off -c synchronous_commit=off");
        return $"Host=127.0.0.1;Port={port};Username=postgres";
    }

    private static string? FindBinaries()
    {
        var exe = OperatingSystem.IsWindows() ? "initdb.exe" : "initdb";
        string[] roots = OperatingSystem.IsWindows()
            ? [Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "PostgreSQL")]
            : ["/usr/lib/postgresql"];
        var versioned = roots.Where(Directory.Exists).SelectMany(Directory.GetDirectories)
            .OrderByDescending(d => int.TryParse(Path.GetFileName(d), out var v) ? v : 0)
            .Select(d => Path.Combine(d, "bin"));
        var onPath = (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries);
        return versioned.Concat(onPath).FirstOrDefault(d => File.Exists(Path.Combine(d, exe)));
    }

    private static int FreePort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }

    private static void Run(string tool, params string[] args)
    {
        // Output is not redirected: the server would inherit the pipe and keep it open.
        var info = new ProcessStartInfo(Path.Combine(_binDir!, tool)) { UseShellExecute = false, CreateNoWindow = true };
        foreach (var arg in args) info.ArgumentList.Add(arg);
        using var process = Process.Start(info)!;
        if (!process.WaitForExit(TimeSpan.FromSeconds(60))) throw new TimeoutException($"{tool} did not finish.");
        if (process.ExitCode != 0) throw new InvalidOperationException($"{tool} failed with exit code {process.ExitCode}.");
    }
}
