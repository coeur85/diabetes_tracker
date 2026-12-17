# Diabetes Tracker

A single-user, mobile-first PWA for logging insulin injections, blood glucose readings and meals.
Free tiers only (Supabase + Cloudflare). The browser talks to Supabase directly; Row Level Security
and database constraints are the security boundary.

## Stack

React 19, Vite, TypeScript (strict), Tailwind CSS v4, React Router, TanStack Query,
react-hook-form + Zod, date-fns + @date-fns/tz, Supabase (Postgres + Auth), Cloudflare Workers
(static assets) via wrangler, Vitest + Testing Library.

## Local setup

1. Install Node 22 or newer.
2. `npm ci`
3. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` (public by design; never use the service-role key).
4. `npm run dev`

## Scripts

| Script               | Purpose                                |
| -------------------- | -------------------------------------- |
| `npm run dev`        | Start the Vite dev server              |
| `npm run build`      | Typecheck and build to `dist/`         |
| `npm run preview`    | Serve the production build locally     |
| `npm run lint`       | ESLint                                 |
| `npm run typecheck`  | TypeScript project check               |
| `npm test`           | Run Vitest once                        |
| `npm run test:watch` | Vitest in watch mode                   |
| `npm run test:e2e`   | Playwright smoke test (local Supabase) |
| `npm run format`     | Prettier                               |
| `npm run db:start`   | Start the local Supabase stack         |
| `npm run db:stop`    | Stop the local Supabase stack          |
| `npm run db:reset`   | Re-apply migrations and seed           |
| `npm run db:test`    | Run pgTAP tests (`supabase test db`)   |
| `npm run db:types`   | Regenerate `src/lib/database.types.ts` |
| `npm run db:push`    | Push migrations to the linked project  |

## Database

Schema, triggers and Row Level Security live in `supabase/migrations/`; pgTAP tests are in
`supabase/tests/database/`. Local development needs Docker.

- `npm run db:start` starts the local stack, `npm run db:test` runs the pgTAP tests.
- `supabase/seed.sql` creates an e2e test user for local and CI use only. It is never run against a
  remote project.
- `src/lib/database.types.ts` was written by hand to match the schema. Regenerate it with
  `npm run db:types` once a database is reachable.
- Remote projects get migrations with `npm run db:push` (after `supabase link`).

### End-to-end tests

A Playwright smoke test (`e2e/smoke.spec.ts`) drives the production build in a mobile Chromium
against the **local** Supabase stack: log in, add/edit/delete a glucose reading, add an insulin
injection and a meal, log out.

```sh
npx supabase start   # needs Docker; seeds the e2e user
npx playwright install chromium   # first time only
npm run test:e2e
```

- `playwright.config.ts` builds and previews the app on port 4173 with `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_PUBLISHABLE_KEY` taken from the local stack (`supabase status`). It refuses to run
  unless the URL is `http://127.0.0.1` or `http://localhost`, so `.env.local` (staging) is never used.
- The test deletes every record it creates, so it can be rerun without resetting the database.

## Creating your user

Sign-ups are disabled, so the single user is created by hand in the Supabase dashboard:

1. Go to Authentication -> Sign In / Providers -> Email and turn off sign-ups ("Allow new users to
   sign up"). Also keep anonymous sign-ins off.
2. Go to Authentication -> Users -> Add user -> Create new user, enter your email and a strong
   password (a long, unique passphrase from a password manager; at least 12 characters), and tick
   **Auto Confirm User**.
3. Log in to the app with that email and password. Your settings row is created on first login.

## Installing the app (PWA)

- **Android (Chrome):** open the site, then menu -> **Install app**.
- **iPhone (Safari):** open the site, tap **Share** -> **Add to Home Screen**, then open the installed
  app and log in once (it has its own storage, separate from Safari).

The service worker caches only the app shell (scripts, styles, fonts, icons). Medical records and
all Supabase requests always go to the network and are never stored on the device. Without a
connection the app opens, shows an offline banner and disables saving.

When a new version is deployed, a bar offers **Reload** or **Later**. The app never reloads by
itself, so a half-filled form is not lost. Regenerate icons from `public/icon.svg` with
`npm run generate-pwa-assets`.

## Branch model

- Feature branch -> PR -> `main`: deploys to **staging**.
- PR `main` -> `production`: deploys to **production**.

Deployment workflows arrive in a later phase.

## Data safety caveats

- **Free-tier pausing.** Supabase pauses free projects after 7 days of inactivity. Daily use keeps
  production active; staging will pause, so restore it from the dashboard before deploying.
- **No downloadable backups.** The free tier offers no backups you can download. There is no export
  feature yet, so treat the data as non-redundant.
- **Password reset.** There is no in-app flow. Reset the password from the Supabase dashboard
  (Authentication -> Users).
- **iOS PWA.** The installed app has storage separate from Safari, so log in once inside the
  installed app.
