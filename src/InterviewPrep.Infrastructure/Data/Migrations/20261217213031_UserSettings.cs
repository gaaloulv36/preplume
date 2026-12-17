using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace InterviewPrep.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class UserSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "UserSettings",
                columns: table => new
                {
                    UserId = table.Column<string>(type: "text", nullable: false),
                    FieldId = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserSettings", x => x.UserId);
                });

            // Same protection as the other user tables; see UserOwnedData.
            migrationBuilder.Sql(
                """
                ALTER TABLE "UserSettings" ADD CONSTRAINT "CK_UserSettings_UserId" CHECK ("UserId" <> '');
                ALTER TABLE "UserSettings" ENABLE ROW LEVEL SECURITY;
                CREATE POLICY "own_rows" ON "UserSettings" TO preplume_app
                    USING ("UserId" = (SELECT current_setting('app.user_id', true)))
                    WITH CHECK ("UserId" = (SELECT current_setting('app.user_id', true)));
                GRANT SELECT, INSERT, UPDATE ON "UserSettings" TO preplume_app;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserSettings");
        }
    }
}
