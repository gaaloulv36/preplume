namespace InterviewPrep.Core.Review;

public static class Sm2
{
    public const double MinEaseFactor = 1.3;

    public static ReviewState Apply(ReviewState s, ReviewGrade g, DateOnly today)
    {
        var q = (int)g;
        int reps, interval;
        if (q < 3)
        {
            reps = 0;
            interval = 1;
        }
        else
        {
            interval = s.Repetitions switch
            {
                0 => 1,
                1 => 6,
                _ => (int)Math.Round(s.IntervalDays * s.EaseFactor, MidpointRounding.AwayFromZero),
            };
            reps = s.Repetitions + 1;
        }

        var ef = Math.Max(MinEaseFactor, s.EaseFactor + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
        return s with { EaseFactor = ef, Repetitions = reps, IntervalDays = interval, DueDate = today.AddDays(interval) };
    }
}
