using InterviewPrep.Infrastructure.Data;

namespace InterviewPrep.Api.Users;

/// <summary>The single user of an installation without login. To be replaced by the signed-in user.</summary>
public sealed class LocalUser : ICurrentUser
{
    public const string UserId = "local";
    public string Id => UserId;
}
