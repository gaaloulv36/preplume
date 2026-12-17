# 0001: Store progress in Neon PostgreSQL

- **Status:** accepted, 2026-12-17
- **Scope:** replaces the local SQLite database. Per-user data and login were added on top of it.

## Context

Preplume is moving from a single-user local app to a hosted one with accounts. It must stay on a free tier. The data is small and relational, there are no file uploads, and early traffic will be low and irregular.

## Decision

Use **Neon Free** for the database, reached only through the ASP.NET Core API with EF Core. Use **Neon Auth** for login, with Firebase Auth as the fallback. Users sign in with Google or an emailed code; there are no passwords.

- Supabase Free pauses a project after a week of low activity and has no backups. Neon suspends after 5 idle minutes and wakes on the next connection.
- Firestore, Appwrite and Convex would require rewriting the data layer. PocketBase still uses SQLite and needs its own server.

Limits checked on 2026-12-17: 1 GB storage, 100 compute-hours and 5 GB egress per project per month, and a 6-hour restore window. When a monthly limit is reached, the database stops until the next month.

## Login tokens

Neon Auth signs tokens with EdDSA (Ed25519). A trial with .NET 10 and a locally generated key showed:

| Case | Result |
|---|---|
| Built-in JWT validation | Rejects valid tokens: the algorithm is not supported |
| Small custom `ICryptoProvider` using BouncyCastle | Accepts the valid token |
| Same provider, altered payload or wrong audience | Rejected |

Neon Auth is therefore usable with a small adapter. This still has to be confirmed with a token issued by a real Neon project.

## Consequences

- The app needs a PostgreSQL connection string and no longer works without a database server.
- The schema is managed by EF Core migrations, applied when the API starts with the owner's connection string.
- The app runs with a restricted login and row-level security. It sets the user per database session, so it needs a direct connection, not the pooled one.
- Remote connections always verify the server's certificate.
- Questions, lessons and problems stay in `content/`: they are versioned source files, not user data.
- **Do not expose the app to the internet** until the code judge is isolated or disabled.
