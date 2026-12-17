using InterviewPrep.Api.Users;
using InterviewPrep.Api.Rewards;
using InterviewPrep.Core.Content;
using InterviewPrep.Core.Rewards;
using InterviewPrep.Core.Matching;
using InterviewPrep.Core.Sessions;
using InterviewPrep.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InterviewPrep.Api.Endpoints;

/// <summary>A null or absent <see cref="Level"/> means Mixed (any level).</summary>
public record CreateSessionRequest(
    string[]? TopicIds, string? JobDescription, int? QuestionCount, int? Minutes, string? Level = null);

public record SessionQuestionDto(string CardId, string Question, string TopicId);

/// <summary><see cref="LevelFilled"/>: the chosen level had too few cards, so adjacent levels filled the session.</summary>
public record SessionCreatedDto(
    Guid Id, DateTime StartedUtc, DateTime EndsUtc, SessionQuestionDto[] Questions, bool LevelFilled);

public record AnswerRequest(string? CardId, string? AnswerText, int? SelfScore);

public record AnswerResponse(string ShortAnswer, string AnswerMarkdown, RewardDto? Reward);

public record SessionSummaryDto(
    Guid Id, DateTime StartedUtc, DateTime EndsUtc, int QuestionCount, int AnsweredCount, double? AverageScore);

public record SessionAnswerDto(
    string CardId, string AnswerText, int SelfScore, bool Late, DateTime AnsweredUtc, string? TopicId);

public record SessionDetailDto(
    Guid Id, DateTime StartedUtc, DateTime EndsUtc, string[] TopicIds, SessionQuestionDto[] Questions,
    SessionAnswerDto[] Answers, double? AverageScore);

public static class SessionEndpoints
{
    private static DateTime Utc(DateTime d) => DateTime.SpecifyKind(d, DateTimeKind.Utc);

    public static IEndpointRouteBuilder MapSessionEndpoints(this IEndpointRouteBuilder app)
    {
        // ?track= limits the topic pool to the field plus core when the session is created; reading or answering a
        // session never needs the track, so older sessions keep working.
        app.MapPost("/api/sessions", async (CreateSessionRequest? request, [FromQuery] string? track, ContentCatalog catalog,
            JobMatcher matcher, AppDbContext db, UserClock clock, CancellationToken ct) =>
        {
            var count = request?.QuestionCount ?? 10;
            var minutes = request?.Minutes ?? 45;
            if (count is < 1 or > 30) return Results.BadRequest(new { error = "questionCount must be between 1 and 30." });
            if (minutes is < 5 or > 120) return Results.BadRequest(new { error = "minutes must be between 5 and 120." });
            if (!CardEndpoints.TryParseLevel(request?.Level, out var level)) return CardEndpoints.InvalidLevel();
            if (TrackFilter.Resolve(catalog, track, out var scope) is { } invalid) return invalid;

            var jd = string.IsNullOrWhiteSpace(request?.JobDescription) ? null : request!.JobDescription;
            IReadOnlyList<string> topicIds;
            if (jd is not null) topicIds = matcher.Match(jd, scope?.TopicIds).StudyTopicIds;
            else if (request?.TopicIds is { Length: > 0 } ids)
                topicIds = scope is null ? ids : ids.Where(id => scope.TopicIds.Contains(id)).ToArray();
            else return Results.BadRequest(new { error = "Provide topicIds or jobDescription." });

            var (picked, levelFilled) = SessionPlanner.PickAtLevel(catalog.Cards, topicIds, count, level, Random.Shared);
            if (picked.Count == 0)
                return Results.BadRequest(new { error = "No questions available for the selected topics." });

            var now = clock.UtcNow;
            var session = new InterviewSession
            {
                UserId = db.CurrentUserId,
                Id = Guid.NewGuid(),
                StartedUtc = now,
                EndsUtc = now.AddMinutes(minutes),
                JobDescription = jd,
                TopicIdsCsv = string.Join(',', topicIds.Distinct(StringComparer.OrdinalIgnoreCase)),
                Questions = picked.Select((c, i) => new SessionQuestion { UserId = db.CurrentUserId, Order = i, CardId = c.Id }).ToList(),
            };
            db.Sessions.Add(session);
            await db.SaveChangesAsync(ct);

            return Results.Ok(new SessionCreatedDto(session.Id, session.StartedUtc, session.EndsUtc,
                picked.Select(ToQuestion).ToArray(), levelFilled));
        });

        app.MapPost("/api/sessions/{id:guid}/answers", async (Guid id, AnswerRequest? request, ContentCatalog catalog,
            AppDbContext db, UserClock clock, XpService xp, CancellationToken ct) =>
        {
            var session = await db.Sessions.Include(s => s.Questions).Include(s => s.Answers)
                .FirstOrDefaultAsync(s => s.Id == id, ct);
            if (session is null) return Results.NotFound();

            if (request?.SelfScore is not (>= 0 and <= 4))
                return Results.BadRequest(new { error = "selfScore must be between 0 and 4." });
            if (string.IsNullOrWhiteSpace(request.CardId))
                return Results.BadRequest(new { error = "cardId is required." });

            var question = session.Questions.FirstOrDefault(q =>
                string.Equals(q.CardId, request.CardId, StringComparison.OrdinalIgnoreCase));
            var card = question is null ? null : catalog.FindCard(question.CardId);
            if (card is null) return Results.BadRequest(new { error = "Card is not part of this session." });

            if (session.Answers.Any(a => string.Equals(a.CardId, card.Id, StringComparison.OrdinalIgnoreCase)))
                return Results.Conflict(new { error = "This question was already answered." });

            var now = clock.UtcNow;
            db.SessionAnswers.Add(new SessionAnswer
            {
                UserId = session.UserId,
                SessionId = session.Id,
                CardId = card.Id,
                AnswerText = request.AnswerText ?? "",
                SelfScore = request.SelfScore.Value,
                AnsweredUtc = now,
                Late = now > session.EndsUtc,
            });
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException ex) when (DbErrors.IsUniqueViolation(ex))
            {
                return Results.Conflict(new { error = "This question was already answered." });
            }

            var awards = new List<(string Key, int Xp, string Kind, string? SourceId)>();
            if (XpRules.AnswerQualifies(request.AnswerText))
            {
                var answer = XpRules.Answer(session.Id, card.Id);
                awards.Add((answer.Key, answer.Xp, answer.Kind, card.Id));
            }
            var answered = await db.SessionAnswers.CountAsync(a => a.SessionId == session.Id, ct);
            if (XpRules.SessionQualifies(session.Questions.Count, answered))
            {
                var done = XpRules.SessionDone(session.Id);
                awards.Add((done.Key, done.Xp, done.Kind, session.Id.ToString("D")));
            }
            var reward = await xp.AwardSafelyAsync(awards, ct);
            return Results.Ok(new AnswerResponse(card.ShortAnswer, card.AnswerMarkdown, reward));
        });

        app.MapGet("/api/sessions", async (AppDbContext db, CancellationToken ct) =>
        {
            var sessions = await db.Sessions.AsNoTracking()
                .Include(s => s.Questions).Include(s => s.Answers).ToListAsync(ct);
            var result = sessions
                .OrderByDescending(s => s.StartedUtc)
                .Select(s => new SessionSummaryDto(s.Id, Utc(s.StartedUtc), Utc(s.EndsUtc), s.Questions.Count,
                    s.Answers.Count, Average(s.Answers)))
                .ToArray();
            return Results.Ok(result);
        });

        app.MapGet("/api/sessions/{id:guid}", async (Guid id, ContentCatalog catalog, AppDbContext db, CancellationToken ct) =>
        {
            var s = await db.Sessions.AsNoTracking().Include(x => x.Questions).Include(x => x.Answers)
                .FirstOrDefaultAsync(x => x.Id == id, ct);
            if (s is null) return Results.NotFound();

            var questions = s.Questions.OrderBy(q => q.Order)
                .Select(q => catalog.FindCard(q.CardId))
                .OfType<QuestionCard>()
                .Select(ToQuestion).ToArray();
            var answers = s.Answers.OrderBy(a => a.AnsweredUtc).ThenBy(a => a.Id)
                .Select(a => new SessionAnswerDto(a.CardId, a.AnswerText, a.SelfScore, a.Late, Utc(a.AnsweredUtc),
                    catalog.FindCard(a.CardId)?.TopicId))
                .ToArray();
            return Results.Ok(new SessionDetailDto(s.Id, Utc(s.StartedUtc), Utc(s.EndsUtc),
                s.TopicIdsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries), questions, answers,
                Average(s.Answers)));
        });

        return app;
    }

    private static SessionQuestionDto ToQuestion(QuestionCard c) => new(c.Id, c.Question, c.TopicId);

    private static double? Average(IReadOnlyCollection<SessionAnswer> answers) =>
        answers.Count == 0 ? null : answers.Average(a => (double)a.SelfScore);
}
