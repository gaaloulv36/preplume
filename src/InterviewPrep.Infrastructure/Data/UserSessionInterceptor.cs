using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace InterviewPrep.Infrastructure.Data;

/// <summary>
/// Tells PostgreSQL who the user is every time a connection is opened; the row-level security policies compare
/// against it. This is session state, so the connection must not go through a transaction-mode pooler.
/// </summary>
public sealed class UserSessionInterceptor : DbConnectionInterceptor
{
    public const string Setting = "app.user_id";

    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData)
    {
        using var command = CreateCommand(connection, eventData);
        command.ExecuteNonQuery();
    }

    public override async Task ConnectionOpenedAsync(DbConnection connection, ConnectionEndEventData eventData, CancellationToken ct = default)
    {
        await using var command = CreateCommand(connection, eventData);
        await command.ExecuteNonQueryAsync(ct);
    }

    private static DbCommand CreateCommand(DbConnection connection, ConnectionEndEventData eventData)
    {
        var command = connection.CreateCommand();
        command.CommandText = $"SELECT set_config('{Setting}', @user, false)";
        var parameter = command.CreateParameter();
        parameter.ParameterName = "user";
        parameter.Value = ((AppDbContext)eventData.Context!).CurrentUserId;
        command.Parameters.Add(parameter);
        return command;
    }
}
