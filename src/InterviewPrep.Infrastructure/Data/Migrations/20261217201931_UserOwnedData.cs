using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace InterviewPrep.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class UserOwnedData : Migration
    {
        // Only what the app does today: history tables can be added to, never edited.
        private static readonly (string Table, string Access)[] Access =
        [
            ("LessonProgress", "SELECT, INSERT, DELETE"),
            ("ReviewStates", "SELECT, INSERT, UPDATE"),
            ("SessionAnswers", "SELECT, INSERT"),
            ("SessionQuestions", "SELECT, INSERT"),
            ("Sessions", "SELECT, INSERT"),
            ("Submissions", "SELECT, INSERT"),
            ("XpEvents", "SELECT, INSERT"),
        ];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SessionAnswers_Sessions_SessionId",
                table: "SessionAnswers");

            migrationBuilder.DropForeignKey(
                name: "FK_SessionQuestions_Sessions_SessionId",
                table: "SessionQuestions");

            migrationBuilder.DropIndex(
                name: "IX_XpEvents_Key",
                table: "XpEvents");

            migrationBuilder.DropIndex(
                name: "IX_Submissions_ProblemId",
                table: "Submissions");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Sessions",
                table: "Sessions");

            migrationBuilder.DropIndex(
                name: "IX_SessionQuestions_SessionId",
                table: "SessionQuestions");

            migrationBuilder.DropIndex(
                name: "IX_SessionAnswers_SessionId_CardId",
                table: "SessionAnswers");

            migrationBuilder.DropPrimaryKey(
                name: "PK_ReviewStates",
                table: "ReviewStates");

            migrationBuilder.DropPrimaryKey(
                name: "PK_LessonProgress",
                table: "LessonProgress");

            migrationBuilder.AddColumn<string>(
                name: "UserId",
                table: "XpEvents",
                type: "text",
                nullable: false,
                defaultValue: "local"); // rows that predate accounts belong to the local user

            migrationBuilder.AddColumn<string>(
                name: "UserId",
                table: "Submissions",
                type: "text",
                nullable: false,
                defaultValue: "local"); // rows that predate accounts belong to the local user

            migrationBuilder.AddColumn<string>(
                name: "UserId",
                table: "Sessions",
                type: "text",
                nullable: false,
                defaultValue: "local"); // rows that predate accounts belong to the local user

            migrationBuilder.AddColumn<string>(
                name: "UserId",
                table: "SessionQuestions",
                type: "text",
                nullable: false,
                defaultValue: "local"); // rows that predate accounts belong to the local user

            migrationBuilder.AddColumn<string>(
                name: "UserId",
                table: "SessionAnswers",
                type: "text",
                nullable: false,
                defaultValue: "local"); // rows that predate accounts belong to the local user

            migrationBuilder.AddColumn<string>(
                name: "UserId",
                table: "ReviewStates",
                type: "text",
                nullable: false,
                defaultValue: "local"); // rows that predate accounts belong to the local user

            migrationBuilder.AddColumn<string>(
                name: "UserId",
                table: "LessonProgress",
                type: "text",
                nullable: false,
                defaultValue: "local"); // rows that predate accounts belong to the local user

            migrationBuilder.AddPrimaryKey(
                name: "PK_Sessions",
                table: "Sessions",
                columns: new[] { "UserId", "Id" });

            migrationBuilder.AddPrimaryKey(
                name: "PK_ReviewStates",
                table: "ReviewStates",
                columns: new[] { "UserId", "CardId" });

            migrationBuilder.AddPrimaryKey(
                name: "PK_LessonProgress",
                table: "LessonProgress",
                columns: new[] { "UserId", "LessonId" });

            migrationBuilder.CreateIndex(
                name: "IX_XpEvents_UserId_Key",
                table: "XpEvents",
                columns: new[] { "UserId", "Key" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_XpEvents_UserId_OccurredUtc",
                table: "XpEvents",
                columns: new[] { "UserId", "OccurredUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_Submissions_UserId_ProblemId",
                table: "Submissions",
                columns: new[] { "UserId", "ProblemId" });

            migrationBuilder.CreateIndex(
                name: "IX_SessionQuestions_UserId_SessionId",
                table: "SessionQuestions",
                columns: new[] { "UserId", "SessionId" });

            migrationBuilder.CreateIndex(
                name: "IX_SessionAnswers_UserId_SessionId_CardId",
                table: "SessionAnswers",
                columns: new[] { "UserId", "SessionId", "CardId" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_SessionAnswers_Sessions_UserId_SessionId",
                table: "SessionAnswers",
                columns: new[] { "UserId", "SessionId" },
                principalTable: "Sessions",
                principalColumns: new[] { "UserId", "Id" },
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_SessionQuestions_Sessions_UserId_SessionId",
                table: "SessionQuestions",
                columns: new[] { "UserId", "SessionId" },
                principalTable: "Sessions",
                principalColumns: new[] { "UserId", "Id" },
                onDelete: ReferentialAction.Cascade);

            // The app connects with a login that is a member of this role; see docs/development.md.
            migrationBuilder.Sql(
                """
                DO $$ BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'preplume_app') THEN
                        CREATE ROLE preplume_app NOLOGIN;
                    END IF;
                END $$;
                GRANT USAGE ON SCHEMA public TO preplume_app;
                GRANT SELECT ON "__EFMigrationsHistory" TO preplume_app;
                """);
            foreach (var (table, access) in Access)
                migrationBuilder.Sql(
                    $"""
                    ALTER TABLE "{table}" ALTER COLUMN "UserId" DROP DEFAULT;
                    ALTER TABLE "{table}" ADD CONSTRAINT "CK_{table}_UserId" CHECK ("UserId" <> '');
                    ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY;
                    CREATE POLICY "own_rows" ON "{table}" TO preplume_app
                        USING ("UserId" = (SELECT current_setting('app.user_id', true)))
                        WITH CHECK ("UserId" = (SELECT current_setting('app.user_id', true)));
                    GRANT {access} ON "{table}" TO preplume_app;
                    """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            foreach (var (table, _) in Access)
                migrationBuilder.Sql(
                    $"""
                    REVOKE ALL ON "{table}" FROM preplume_app;
                    DROP POLICY "own_rows" ON "{table}";
                    ALTER TABLE "{table}" DISABLE ROW LEVEL SECURITY;
                    """);

            migrationBuilder.DropForeignKey(
                name: "FK_SessionAnswers_Sessions_UserId_SessionId",
                table: "SessionAnswers");

            migrationBuilder.DropForeignKey(
                name: "FK_SessionQuestions_Sessions_UserId_SessionId",
                table: "SessionQuestions");

            migrationBuilder.DropIndex(
                name: "IX_XpEvents_UserId_Key",
                table: "XpEvents");

            migrationBuilder.DropIndex(
                name: "IX_XpEvents_UserId_OccurredUtc",
                table: "XpEvents");

            migrationBuilder.DropIndex(
                name: "IX_Submissions_UserId_ProblemId",
                table: "Submissions");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Sessions",
                table: "Sessions");

            migrationBuilder.DropIndex(
                name: "IX_SessionQuestions_UserId_SessionId",
                table: "SessionQuestions");

            migrationBuilder.DropIndex(
                name: "IX_SessionAnswers_UserId_SessionId_CardId",
                table: "SessionAnswers");

            migrationBuilder.DropPrimaryKey(
                name: "PK_ReviewStates",
                table: "ReviewStates");

            migrationBuilder.DropPrimaryKey(
                name: "PK_LessonProgress",
                table: "LessonProgress");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "XpEvents");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "Submissions");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "Sessions");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "SessionQuestions");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "SessionAnswers");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "ReviewStates");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "LessonProgress");

            migrationBuilder.AddPrimaryKey(
                name: "PK_Sessions",
                table: "Sessions",
                column: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_ReviewStates",
                table: "ReviewStates",
                column: "CardId");

            migrationBuilder.AddPrimaryKey(
                name: "PK_LessonProgress",
                table: "LessonProgress",
                column: "LessonId");

            migrationBuilder.CreateIndex(
                name: "IX_XpEvents_Key",
                table: "XpEvents",
                column: "Key",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Submissions_ProblemId",
                table: "Submissions",
                column: "ProblemId");

            migrationBuilder.CreateIndex(
                name: "IX_SessionQuestions_SessionId",
                table: "SessionQuestions",
                column: "SessionId");

            migrationBuilder.CreateIndex(
                name: "IX_SessionAnswers_SessionId_CardId",
                table: "SessionAnswers",
                columns: new[] { "SessionId", "CardId" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_SessionAnswers_Sessions_SessionId",
                table: "SessionAnswers",
                column: "SessionId",
                principalTable: "Sessions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_SessionQuestions_Sessions_SessionId",
                table: "SessionQuestions",
                column: "SessionId",
                principalTable: "Sessions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
