# Interview Prep web

Angular 21 front end. API calls go to `/api`, proxied to `http://localhost:5080` (`proxy.conf.json`).

- `npx ng serve` - dev server on http://localhost:4200 (start the API first: `dotnet run --project src/InterviewPrep.Api`)
- `npx ng test --watch=false` - unit tests (Vitest)
- `npx ng build` - production build
