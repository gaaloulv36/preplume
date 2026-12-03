using InterviewPrep.Core.Content;
using InterviewPrep.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Api.Stats;

public record SectionStatsDto(int Cards, int Reviewed, int Mastered, int DueToday, int MasteryPercent);

public static class CardStats
{
    public const int MasteredIntervalDays = 6;

    /// <summary>The local calendar day (storage stays UTC).</summary>
    public static DateOnly Today(TimeProvider time) => DateOnly.FromDateTime(time.GetLocalNow().DateTime);

    /// <summary>A card is due when unseen or its due date is today or earlier.</summary>
    public static bool IsDue(DateOnly? dueDate, DateOnly today) => dueDate is null || dueDate <= today;

    public static async Task<Dictionary<string, ReviewStateEntity>> LoadStates(AppDbContext db, CancellationToken ct = default) =>
        await db.ReviewStates.AsNoTracking().ToDictionaryAsync(r => r.CardId, StringComparer.OrdinalIgnoreCase, ct);

    public static SectionStatsDto Compute(
        IEnumerable<QuestionCard> cards, IReadOnlyDictionary<string, ReviewStateEntity> states, DateOnly today)
    {
        int total = 0, reviewed = 0, mastered = 0, due = 0;
        foreach (var card in cards)
        {
            total++;
            if (states.TryGetValue(card.Id, out var state))
            {
                reviewed++;
                if (state.IntervalDays >= MasteredIntervalDays) mastered++;
                if (IsDue(state.DueDate, today)) due++;
            }
            else
            {
                due++;
            }
        }
        var mastery = total == 0 ? 0 : (int)Math.Round(100.0 * mastered / total, MidpointRounding.AwayFromZero);
        return new SectionStatsDto(total, reviewed, mastered, due, mastery);
    }
}
