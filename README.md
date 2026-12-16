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

| Script               | Purpose                            |
| -------------------- | ---------------------------------- |
| `npm run dev`        | Start the Vite dev server          |
| `npm run build`      | Typecheck and build to `dist/`     |
| `npm run preview`    | Serve the production build locally |
| `npm run lint`       | ESLint                             |
| `npm run typecheck`  | TypeScript project check           |
| `npm test`           | Run Vitest once                    |
| `npm run test:watch` | Vitest in watch mode               |
| `npm run format`     | Prettier                           |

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
