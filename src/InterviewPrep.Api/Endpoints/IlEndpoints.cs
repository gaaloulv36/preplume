using InterviewPrep.Compilation;

namespace InterviewPrep.Api.Endpoints;

public record IlRequest(string? Code, bool Optimize);

public static class IlEndpoints
{
    public static IEndpointRouteBuilder MapIlEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/il", (IlRequest request) =>
        {
            if (string.IsNullOrWhiteSpace(request.Code))
                return Results.BadRequest(new { error = "Code is required." });
            return Results.Ok(IlDisassembler.Disassemble(request.Code, request.Optimize));
        });
        return app;
    }
}
