using InterviewPrep.Infrastructure.Data;

namespace InterviewPrep.Api.Users;

/// <summary>The user from the validated token. Empty outside a signed-in request, which matches no rows.</summary>
public sealed class SignedInUser(IHttpContextAccessor http) : ICurrentUser
{
    public string Id => http.HttpContext?.User is { Identity.IsAuthenticated: true } user ? user.FindFirst("sub")?.Value ?? "" : "";
}
