# Diabetes Tracker

A simple phone app for people with diabetes to log **blood glucose**, **insulin** and **meals**,
and see how they relate over the day.

It is a free, private, single-user web app that you install on your phone's home screen (a PWA).
It runs on free tiers only: your data lives in your own Supabase database and the app is hosted
on your own Cloudflare account. Nobody else can read your records. The one exception is the
optional meal nutrition estimate: tapping it sends that meal's description (only the text, never
other records) to an AI model through OpenRouter.

> This app is a personal logbook, not a medical device. It does not give dosing advice. Talk to
> your care team about your treatment.

## Screenshots

|                                                    Today                                                     |                         Glucose history                         |                                     Add a meal                                      |                                    PDF report                                    |
| :----------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------: | :---------------------------------------------------------------------------------: | :------------------------------------------------------------------------------: |
| ![Today screen with a 36-hour glucose chart, latest reading and today's log](docs/screenshots/dashboard.png) | ![Glucose history grouped by day](docs/screenshots/glucose.png) | ![Add meal form with category, items, date and time](docs/screenshots/meal-new.png) | ![Report screen to download a PDF for a date range](docs/screenshots/report.png) |

_Screenshots use made-up sample data._

## What it does

- **Log in seconds:** one tap for a glucose reading, an insulin dose (units) or a meal (one item
  per line, with breakfast / lunch / dinner / snack / fourth meal).
- **Today at a glance:** latest reading, last insulin dose, a glucose chart (tap a point to see its
  value and time) and a timeline of everything logged, for the last 24 hours, 36 hours, 2 days,
  1 week or a date range you pick.
- **History:** separate lists for glucose, insulin and meals; tap any entry to edit or delete it.
- **PDF report:** choose a date range and download a PDF to share with your doctor.
- **mg/dL or mmol/L:** pick your default unit in settings. Readings are stored exactly as entered.
- **Time zones:** each entry keeps the time zone it was logged in, so travel does not shift your
  history.
- **Private by design:** only your account can read your data (Postgres Row Level Security). The
  app stores no records on the phone, and sign-ups are off so nobody else can create an account.
- **Nutrition estimate (optional):** tap a button on the meal form to estimate carbs, protein, fat
  and calories. Only the meal's description is sent, through OpenRouter, to providers with zero data
  retention. The numbers are estimates: check them before using them for insulin doses.

## Use it with your own accounts

You need free accounts on [GitHub](https://github.com), [Supabase](https://supabase.com) and
[Cloudflare](https://cloudflare.com). No coding is needed; it takes about 30 minutes.

1. **Fork this repository** on GitHub (button at the top right of the repository page).
2. **Create a Supabase project** (free plan). From the project's settings, note:
   - the **project ref** (the `xxxx` in `https://xxxx.supabase.co`) and the **project URL**,
   - the **publishable key** (Project Settings -> API Keys). It is public by design. Never use the
     secret / service-role key.
   - the **database password** you chose when creating the project.
   - Create a **Supabase access token** under Account -> Access tokens.
3. **Lock down sign-in and create your user** as described in
   [Creating your user](#creating-your-user) (turn off sign-ups, then add yourself with
   "Auto Confirm User").
4. **Point the app's security policy at your project.** In your fork, edit `public/_headers` and
   replace `https://yyathgbjzwpibprfcivo.supabase.co` with your own project URL. Commit the change.
5. **Get Cloudflare details:** your **account ID** (shown on the Workers & Pages overview) and an
   **API token** made from the "Edit Cloudflare Workers" template.
6. **Add them to GitHub.** In your fork go to Settings -> Environments -> New environment, name it
   `production`, and add:
   - Secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `CLOUDFLARE_API_TOKEN`,
     `CLOUDFLARE_ACCOUNT_ID`
   - Variables: `SUPABASE_PROJECT_REF`, `VITE_SUPABASE_URL` (your project URL),
     `VITE_SUPABASE_PUBLISHABLE_KEY`
7. **Deploy.** In your fork, enable GitHub Actions (Actions tab), then create a branch named
   `production` from `main`. The **Deploy** workflow sets up the database and publishes the app.
   The app's address is at the end of the "Deploy Worker" step, like
   `https://diabetes-tracker.<your-subdomain>.workers.dev`.
8. **Install it on your phone:** open that address, log in, and add it to your home screen (see
   [Installing the app](#installing-the-app-pwa)).

To update later, sync your fork's `main` with this repository and merge `main` into `production`.
More detail is in [Deployment (production)](#deployment-production).

## For developers

The rest of this file covers local development, testing and the release process. The browser
talks to Supabase directly; Row Level Security and database constraints are the security
boundary.

## Stack

React 19, Vite, TypeScript (strict), Tailwind CSS v4, React Router, TanStack Query,
react-hook-form + Zod, date-fns + @date-fns/tz, Supabase (Postgres + Auth), Cloudflare Workers
(static assets) via wrangler, Vitest + Testing Library.

## Local setup

Local development runs against the **local** Supabase stack (this is the staging environment).
There is no hosted staging.

1. Install Node 22 or newer and Docker.
2. `npm ci`
3. `npx supabase start` (applies migrations and `supabase/seed.sql`).
4. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL=http://127.0.0.1:54321` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` to the `PUBLISHABLE_KEY` from `npx supabase status -o env`
   (public by design; never use the service-role key).
5. `npm run dev`

To try the meal nutrition estimate locally, copy `supabase/functions/.env.example` to
`supabase/functions/.env`, set `OPENROUTER_API_KEY`, then run `npx supabase stop` and
`npx supabase start` (a `start` on a running stack does not reload the key), or run
`npx supabase functions serve estimate-meal --env-file supabase/functions/.env`. The file is
git-ignored. The model is the `MODEL` constant in `supabase/functions/estimate-meal/openrouter.ts`.
Tests never call a model; they use a fake one.

The seeded local user `e2e@example.test` can log in locally; see `supabase/seed.sql` for the
password. Do not point local development at production.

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
- Production gets migrations from the deploy workflow; `npm run db:push` is only for manual use
  after `supabase link`.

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
  unless the URL is `http://127.0.0.1` or `http://localhost`, so `.env.local` is never used.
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

- `main` is the integration branch. Pushes and PRs run CI only (lint, typecheck, unit tests, build,
  pgTAP, Playwright e2e); nothing is deployed.
- `production` deploys to production (Supabase migrations, then the Cloudflare Worker).
- Local Supabase (`npx supabase start`) is the staging environment; CI uses the same stack.
- Flow: feature branch -> PR to `main` -> PR `main` -> `production`.

## Deployment (production)

The existing Supabase project (`yyathgbjzwpibprfcivo`) is production. `.github/workflows/deploy.yml`
runs on every push to `production`: it reuses the CI workflow, then applies `supabase/migrations`
(never the seed), sets the Edge Function secret from GitHub and deploys the `estimate-meal` Edge
Function, then deploys the Worker with `wrangler deploy`. Migrations run before the Worker deploys, so each migration must be backward-compatible with the app version currently deployed.

One-time setup:

1. **Supabase auth.** In the dashboard go to Authentication -> Sign In / Providers and turn OFF
   "Allow new users to sign up"; keep the Email provider on. Create the single user as described in
   [Creating your user](#creating-your-user).
2. **Supabase credentials.** Create an access token (Account -> Access tokens) and have the
   database password ready (Project Settings -> Database; reset it there if lost).
3. **Cloudflare.** Note your account ID and create an API token from the "Edit Cloudflare Workers"
   template (or a minimal one with Account -> Workers Scripts: Edit).
4. **GitHub environment.** Settings -> Environments -> `production`:
   - Secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `CLOUDFLARE_API_TOKEN`,
     `CLOUDFLARE_ACCOUNT_ID`.
   - Optional secret `OPENROUTER_API_KEY`, for the meal nutrition estimate. The deploy copies it
     into the Edge Function's Supabase secrets. Without it everything else deploys and works; on a
     fresh install tapping Estimate nutrition shows an error. Removing the GitHub secret later does
     not remove the stored copy (see Rollback for how to disable estimates).
   - Variables: `SUPABASE_PROJECT_REF`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
     (the last two are public by design).
   - Optionally restrict the environment to the `production` branch and add required reviewers.
5. **Branch protection** for `main` and `production`: require a PR and the CI checks `check`, `db`
   and `e2e`; disallow force pushes.
6. **First release.** Create the `production` branch from `main` and push it. The Worker URL is
   printed by wrangler (`diabetes-tracker.<subdomain>.workers.dev`).
7. **Verify.** `curl -sI <url>` should show the CSP and HSTS headers. Then install the app on your
   phone (see Installing the app).

The CSP `connect-src` in `public/_headers` is pinned to the production Supabase project. If the
project changes, update it.

Password reset: Supabase dashboard -> Authentication -> Users.

Rollback: revert the change on the `production` branch to redeploy the previous app, but keep every
applied file in `supabase/migrations/`: `supabase db push` stops the deploy if one is missing.
Migrations are forward-only; to undo one, write a new migration.

A Worker rollback does not touch the `estimate-meal` Edge Function: it stays callable by signed-in
users. To stop all calls to OpenRouter, delete the function
(`npx supabase functions delete estimate-meal --project-ref <ref>`), remove its stored key
(`npx supabase secrets unset OPENROUTER_API_KEY --project-ref <ref>`), or revoke the key in
OpenRouter.
A later deploy restores them only from a revision whose `deploy.yml` deploys the function (and
sets the secret only if `OPENROUTER_API_KEY` is set in GitHub); a rollback to a revision from
before this feature never restores the function.

## Data safety caveats

- **Free-tier pausing.** Supabase pauses free projects after 7 days of inactivity. Daily use keeps
  production active; if it ever pauses, restore it from the dashboard.
- **No downloadable backups.** The free tier offers no backups you can download. The PDF report is
  for reading, not a backup you can restore, so treat the data as non-redundant.
- **Password reset.** There is no in-app flow. Reset the password from the Supabase dashboard
  (Authentication -> Users).
- **iOS PWA.** The installed app has storage separate from Safari, so log in once inside the
  installed app.

## License

[MIT](LICENSE)

The PDF report embeds IBM Plex Sans Arabic for Arabic meal descriptions
(`src/features/report/fonts/`), licensed under the
[SIL Open Font License 1.1](src/features/report/fonts/IBMPlexSansArabic-OFL.txt).
