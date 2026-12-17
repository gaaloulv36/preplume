# Development guide

## Prerequisites

- .NET 10 SDK (pinned by `global.json`, roll-forward to the latest feature band)
- Node 24 (npm 11)
- Optional: Docker Desktop for the container image

## Dev mode (two terminals)

```powershell
# terminal 1: API on http://localhost:5080
dotnet run --project src/InterviewPrep.Api

# terminal 2: Angular dev server (proxies /api to :5080)
cd web
npm ci        # first time only
npx ng serve
```

Open http://localhost:4200. The dev server reloads on save; restart the API after backend or content changes (content is loaded once at startup).

In the Claude desktop app, `.claude/launch.json` defines `api` and `web` configurations that start the same two processes.

## Production run (single process)

`dotnet publish -c Release` builds the Angular app (`npm ci` + `ng build`) and ships it as the API's `wwwroot`, so one process serves both UI and API.

```powershell
dotnet publish src/InterviewPrep.Api -c Release -o publish
cd publish
$env:Content__Root = "..\content"
$env:ConnectionStrings__Default = "<restricted login's connection string>"
dotnet InterviewPrep.Api.dll --urls http://localhost:5080
```

Open http://localhost:5080. Use `-p:SkipWebBuild=true` to skip the web build when `wwwroot` is already populated.
The default content path (`../../content`) is relative to the API project directory, so the override above is needed when running from a publish folder elsewhere.

## Docker

Docker Desktop must be running.

```powershell
docker build -t preplume .
$env:ConnectionStrings__Default = "<restricted login's connection string>"
docker run -p 5080:5080 -e ConnectionStrings__Default preplume
```

Then open http://localhost:5080.

- The image runs as a non-root user, bundles `content/`, and keeps no data of its own.
- "Today" and the streak use the time zone sent by the browser.

## Tests

```powershell
dotnet test                      # Core, Runner (judge), Content, Api
cd web
npx ng test --watch=false        # Angular unit tests (Vitest)
npx ng build                     # production build + bundle budgets
```

The Api tests run against real PostgreSQL 13 or newer, never against Neon. They start a throwaway server from a local PostgreSQL installation and delete it afterwards. To use another disposable server, set `PREPLUME_TEST_PG` to its connection string.

`tests/InterviewPrep.Content.Tests` validates the real `content/` folder: every reference solution must pass its tests through the judge, every starter must compile, and counts/links must be consistent.

## Database

Progress is stored in PostgreSQL on [Neon](https://neon.com). See [the decision record](decisions/0001-neon-postgres.md).

### Connect to Neon

The API uses two database logins:

| Setting | Login | Used for |
|---|---|---|
| `ConnectionStrings:Default` | A restricted login (`preplume_api` below) | Everything the running app does |
| `ConnectionStrings:Migrations` | The database owner (`neondb_owner`) | Creating and changing tables at startup. Optional once the schema is up to date. |

The owner can bypass row-level security, so the API refuses to start if `Default` uses it.

1. Create a free Neon project. In its **SQL Editor**, create the restricted login with a long random password:

   ```sql
   CREATE ROLE preplume_app NOLOGIN;
   CREATE ROLE preplume_api LOGIN PASSWORD '<long random password>' IN ROLE preplume_app;
   ```

2. Choose **Connect** and turn connection pooling **off**. The app sets the current user on each database session, which Neon's pooler does not support.
3. Copy each login's `postgresql://...` string, and store it outside the repository with .NET user-secrets:

   ```powershell
   dotnet user-secrets set "ConnectionStrings:Default" (Get-Clipboard) --project src/InterviewPrep.Api      # preplume_api
   dotnet user-secrets set "ConnectionStrings:Migrations" (Get-Clipboard) --project src/InterviewPrep.Api   # neondb_owner
   ```

4. Start the API. It creates the tables on first start.

User-secrets are only read in the Development environment, which `dotnet run` uses. Everywhere else, set the `ConnectionStrings__Default` environment variable. On a public server, apply migrations during deployment and do not give the app the owner's string. Never commit the connection string.

Both `postgresql://` URLs and `Host=...;Username=...` strings work. Connections to remote servers always verify the server's certificate.

### Change the schema

Edit the entities, then create a migration and commit it:

```powershell
dotnet tool restore
dotnet ef migrations add <Name> --project src/InterviewPrep.Infrastructure --output-dir Data/Migrations
```

Migrations are applied when the API starts with `ConnectionStrings:Migrations` set.

A table that holds user data must implement `IUserOwned`, have a query filter in `AppDbContext`, and get row-level security, a policy and grants in its migration (see `UserOwnedData`). `UserIsolationTests` fails if one is missing.

## Troubleshooting

- **The API stops with "No database is configured"**: follow [Connect to Neon](#connect-to-neon).
- **`dotnet test` fails with file-lock errors on Windows** — a running API (`dotnet run`) locks `src/InterviewPrep.Api/bin`. Stop it first.
- **Dashboard says "Could not reach the API"** — the API isn't running on :5080, or the dev server was started without the proxy (`npx ng serve` picks up `proxy.conf.json` automatically).
- **A submission always times out** — the judge has a 5 s budget per run, including compile and process start-up.
