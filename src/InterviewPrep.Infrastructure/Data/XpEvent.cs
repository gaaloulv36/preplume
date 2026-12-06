namespace InterviewPrep.Infrastructure.Data;

/// <summary>Append-only XP ledger row. <see cref="Key"/> is unique, so an achievement pays at most once.</summary>
public class XpEvent
{
    public long Id { get; set; }
    public string Key { get; set; } = "";
    public string Kind { get; set; } = "";
    public string? SourceId { get; set; }
    public int Xp { get; set; }
    public DateTime OccurredUtc { get; set; }
}
