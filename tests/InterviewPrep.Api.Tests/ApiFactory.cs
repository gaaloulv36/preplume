using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace InterviewPrep.Api.Tests;

public class ApiFactory : WebApplicationFactory<Program>
{
    public static string TestContentRoot => Path.Combine(AppContext.BaseDirectory, "TestContent");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Content:Root", TestContentRoot);
    }
}
