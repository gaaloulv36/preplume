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
$env:ConnectionStrings__Default = "Data Source=..\data\interviewprep.db"
dotnet InterviewPrep.Api.dll --urls http://localhost:5080
```

Open http://localhost:5080. Use `-p:SkipWebBuild=true` to skip the web build when `wwwroot` is already populated.
Defaults (`../../content`, `../../data/interviewprep.db`) are relative to the API project directory, so the overrides above are needed when running from a publish folder elsewhere.

## Docker

Docker Desktop must be running.

```powershell
docker build -t preplume .
docker run -p 5080:5080 -v ${PWD}/data:/app/data preplume
```

Then open http://localhost:5080.

- The image runs as a non-root user, bundles `content/`, and keeps the SQLite database in the `/app/data` volume.
- On Linux the host `./data` directory must be writable by the container user (APP_UID 1654): run `sudo chown 1654 ./data`, or use a named volume (`-v preplume-data:/app/data`).
- "Today" and the streak use the local day. Containers run in UTC unless you set a time zone, e.g. `-e TZ=Europe/Berlin`.

## Tests

```powershell
dotnet test                      # Core, Runner (judge), Content, Api
cd web
npx ng test --watch=false        # Angular unit tests (Vitest)
npx ng build                     # production build + bundle budgets
```

`tests/InterviewPrep.Content.Tests` validates the real `content/` folder: every reference solution must pass its tests through the judge, every starter must compile, and counts/links must be consistent.

## Database

SQLite at `data/interviewprep.db` (gitignored). There are no EF migrations: the schema is created with `EnsureCreated()`, and the `LessonProgress` table is added automatically to older databases at startup. For any other schema change, delete `data/interviewprep.db` and restart — this resets review progress.

## Troubleshooting

- **`dotnet test` fails with file-lock errors on Windows** — a running API (`dotnet run`) locks `src/InterviewPrep.Api/bin`. Stop it first.
- **Dashboard says "Could not reach the API"** — the API isn't running on :5080, or the dev server was started without the proxy (`npx ng serve` picks up `proxy.conf.json` automatically).
- **A submission always times out** — the judge has a 5 s budget per run, including compile and process start-up.
