namespace InterviewPrep.Core.Review;

public record ReviewState(string CardId, double EaseFactor, int Repetitions, int IntervalDays, DateOnly DueDate)
{
    public static ReviewState New(string cardId, DateOnly today) => new(cardId, 2.5, 0, 0, today);
}
