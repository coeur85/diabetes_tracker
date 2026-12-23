# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Single-user, mobile-first PWA for logging insulin injections, glucose readings and meals. React SPA
served by an assets-only Cloudflare Worker; the browser talks to Supabase directly. **The only
server-side code is the `estimate-meal` Edge Function (estimates meal nutrition through OpenRouter,
never touches the DB, `verify_jwt` on plus a signed-in-user check); Postgres RLS, CHECK constraints and triggers are the security and validation
boundary for all data.** See `README.md` for setup, deployment runbook and data-safety caveats.

## Commands

```sh
npm run dev                 # Vite dev server (uses .env.local; should point at local Supabase)
npm run lint                # ESLint
npm run typecheck           # tsc -b --noEmit
npm test                    # Vitest once
npx vitest run src/features/dashboard/chart.test.ts   # single file
npx vitest run -t "lists the period newest first"     # single test by name
npm run build               # tsc -b && vite build

npx supabase start          # local stack (Docker); applies migrations + supabase/seed.sql
npm run db:test             # pgTAP tests in supabase/tests/database/
npm run db:reset            # re-apply migrations and seed
npm run db:types            # regenerate src/lib/database.types.ts from the local DB
npm run test:e2e            # Playwright smoke; needs local Supabase running
```

- When checking exit codes locally, don't pipe through `tail`/`head` (it masks failures); CI runs
  `lint`, `typecheck`, `test`, `build` as separate steps.
- Vitest pins `VITE_SUPABASE_URL` to a dummy value in `vite.config.ts`, so unit tests must mock
  every network-touching hook/API (`vi.mock('./api', ...)`, `vi.mock('../settings/useSettings', ...)`).
  An unmocked hook passes or fails depending on the machine — CI will catch it.
- Playwright (`playwright.config.ts`) builds + previews on port 4173, reads keys from
  `supabase status`, and refuses any non-localhost Supabase URL. The smoke test deletes everything
  it creates, so it runs against a non-empty DB; use distinctive values and wait for loading before
  calling `count()`.
- Seed user for local/CI only: `e2e@example.test` (password in `supabase/seed.sql`).
- `gh` may not be on PATH in Git Bash: use `"/c/Program Files/GitHub CLI/gh.exe"`.

## Environments and release flow

- **Local Docker Supabase is staging**; CI uses the same stack. The hosted Supabase project
  `yyathgbjzwpibprfcivo` is **production**. Never point local dev or tests at production.
- `main`: CI only (`.github/workflows/ci.yml`, jobs `check`, `db`, `e2e`).
- `production`: `deploy.yml` reuses CI via `workflow_call`, then `supabase db push` (migrations
  only, never the seed), builds with `vars.VITE_*`, and runs `wrangler deploy`. Requires approval in
  the `production` GitHub environment.
- Flow: commit to `main` → PR `main` → `production` (merge commit, not squash) → user merges and
  approves the deploy.
- Migrations run before the Worker deploys, so each must be backward-compatible with the live app.
  Migrations are forward-only.

## Architecture

- `src/app/`: router, providers (TanStack Query with `networkMode: 'always'` so offline fails fast
  instead of hanging), `AuthGuard` (UX only — RLS is the real boundary), bottom-nav `Layout`,
  PWA `UpdatePrompt`.
- `src/features/<type>/` for `glucose`, `insulin`, `meals`, each with the same shape:
  - `schema.ts` (Zod form schema), `api.ts` (Supabase queries; throw on `error`, explicit column
    lists), `hooks.ts` (Query hooks; mutations call `invalidateDashboard` from
    `src/lib/queryKeys.ts`), `*Form`, `*NewPage`, `*EditPage`, `*ListPage`.
  - History lists use keyset pagination on `(occurred_at desc, id desc)` via `src/lib/keyset.ts`.
- `src/features/dashboard/`: a "Last" period dropdown (24 hours / 36 hours default / 2 days /
  1 week / Period = From–To dates, max 31 days; `period.ts` resolves it to display + fetch ranges)
  that drives both the glucose chart (`chart.ts` holds the pure scale/tick/geometry helpers;
  `GlucoseChart.tsx` renders SVG with tappable points) and the log (`ActivityLog.tsx` /
  `ActivitySpine.tsx`, newest first, day headings when the window spans days).
  Latest reading/injection and the add tiles are hidden when Period is selected. The choice is
  kept in sessionStorage (`usePeriodSelection.ts`; option and dates only) until the app is closed;
  the last option other than Period is also saved on the account (`user_settings.dashboard_period`),
  so reopening the app on any device restores it. Logging out clears the session's choice. A saved
  range that no longer validates falls back to the default range.
- `supabase/functions/estimate-meal/`: Edge Function (Deno) that estimates meal nutrition through
  OpenRouter. `estimate.ts` is pure and runtime-agnostic (CORS, signed-in-user check, validation,
  prompt, totals; limits mirror `src/lib/limits.ts`); `openrouter.ts` makes the model call (the
  model is the `MODEL` constant, changed in code, not config); `index.ts` is the Deno entry and is
  excluded from `tsc`. Needs `OPENROUTER_API_KEY` (local: `supabase/functions/.env`; production:
  GitHub `production` environment secret, which `deploy.yml` copies into Supabase). Tests use a
  fake model or fake fetch; CI never calls a model.
- `src/components/ui/`: shared form controls, lists, dialogs, toast, icons. Record-type colours
  come from Tailwind tokens in `src/index.css` (glucose / insulin / meal).
- `src/lib/`: `supabase.ts` (lazy client), `limits.ts` (**single source of validation limits,
  mirrored by the DB**), `datetime.ts` / `occurredAt.ts` (zone-aware date handling),
  `navigation.ts` (`?from=` return paths, same-origin only).

### Domain rules that span frontend and DB

- Validation exists in both places: Zod + `src/lib/limits.ts` on the client, and CHECKs/enums/
  triggers in `supabase/migrations/`. Change both together and update the pgTAP tests.
- Every record stores `occurred_at` (timestamptz) plus the IANA `time_zone` it was entered in, and
  is displayed in that zone. "Today" uses the device's current zone. A trigger rejects
  `occurred_at` more than 10 minutes in the future or before 2000-01-01, and keeps `user_id` /
  `created_at` immutable.
- Glucose unit is stored per reading (mg/dL or mmol/L) and **never converted**. The settings unit
  only sets the default for new readings; views that need one unit (the chart) show the other unit
  as a count, not converted.
- Meal descriptions: each line is one item (`mealItems` in `meals/schema.ts`).
- RLS policies are owner-only using `(select auth.uid()) = user_id`; `user_id` defaults to
  `auth.uid()`, so the client never sends it.

## Constraints

- Never use the Supabase service-role key anywhere in this repo.
- Don't log medical record contents (`no-console` allows only `warn`/`error`; error toasts are
  generic).
- The service worker precaches only the app shell; never cache Supabase responses or store records
  in Cache Storage/IndexedDB/localStorage.
- CSP (`public/_headers`) has `style-src 'self'`: no inline `style` attributes — use Tailwind
  classes or SVG presentation attributes. `connect-src` is pinned to the production Supabase URL.
- Don't add features beyond what was asked without discussing them first. Prefer free tiers and
  simplicity.
- Original workflow: Opus plans and reviews; Sonnet subagents write code; commit and push after
  each change set.
- **Before opening a PR (and before pushing fixes to one), run the CodeRabbit CLI locally**:
  `coderabbit review --agent --base <target> -c CLAUDE.md`, where `<target>` is the PR's base
  branch (`main`, or `production` for a release PR). With no scope flag it reviews committed
  and uncommitted changes together (`--committed` / `--uncommitted` each cover only part of the
  branch); add `--include-untracked` for new files not yet added to Git. Fix its valid findings
  first: the hosted review allows about one run per hour, and each extra round costs that wait.
  On Windows it lives at `%LOCALAPPDATA%\Programs\coderabbit\coderabbit.exe` (alias `cr`);
  install/sign-in docs at `https://docs.coderabbit.ai/cli`. If it can't run or isn't signed in,
  say so before opening the PR rather than skipping silently.
- **After opening a PR into `main`, comment `@coderabbitai review` straight away.** CodeRabbit
  skips automatic reviews on this repository (it has fewer than 10 stars), so a review only runs
  when requested. Request it again when a review ends without approving or requesting changes;
  if a failed review says the commit was already reviewed, use `@coderabbitai full review`. CodeRabbit approves the PR; address its findings with new commits
  and request a review again until it approves. Don't merge the PR yourself.
