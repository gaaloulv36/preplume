namespace InterviewPrep.Core.Content;

public record Lesson(
    string Id, string Title, string Summary, int Minutes, int Order, string[] RelatedTopicIds, string Markdown);
