namespace InterviewPrep.Api.Users;

/// <summary>
/// The user's calendar. Storage is UTC, but due cards, streaks and the daily goal follow the local day. The browser
/// sends its IANA time zone with every request; without a valid one the server's zone is used.
/// </summary>
public sealed class UserClock(TimeProvider time, IHttpContextAccessor http)
{
    public const string Header = "X-Time-Zone";

    private readonly TimeZoneInfo _zone =
        http.HttpContext?.Request.Headers[Header].ToString() is { Length: > 0 and <= 64 } id
        && TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone)
            ? zone
            : time.LocalTimeZone;

    public DateTime UtcNow => time.GetUtcNow().UtcDateTime;

    public DateOnly Today => LocalDay(UtcNow);

    public DateOnly LocalDay(DateTime utc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), _zone));
}
