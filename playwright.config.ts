import { execSync } from 'node:child_process';
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const LOCAL_URL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/;

/** Publishable (anon) key of the local Supabase stack. Never reads the secret/service-role key. */
function localPublishableKey(): string {
  const output = execSync('npx supabase status -o env', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const values = new Map<string, string>();
  for (const line of output.split(/\r?\n/)) {
    const match = /^([A-Z_]+)="(.*)"$/.exec(line.trim());
    if (match?.[1] && match[2] !== undefined) values.set(match[1], match[2]);
  }
  const key = values.get('PUBLISHABLE_KEY') ?? values.get('ANON_KEY');
  if (!key) throw new Error('Could not read the local Supabase key. Run `npx supabase start`.');
  return key;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321';

// The e2e suite creates and deletes records, so it must never run against a hosted project.
if (!LOCAL_URL.test(supabaseUrl)) {
  throw new Error(
    `Refusing to run e2e tests against "${supabaseUrl}". VITE_SUPABASE_URL must point at the local Supabase stack (http://127.0.0.1 or http://localhost).`,
  );
}

const supabasePublishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? localPublishableKey();

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'on-first-retry',
    // Keep runs deterministic: no service worker caching between tests.
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    // Process env takes precedence over .env.local in Vite, so these always win over `.env.local`.
    env: {
      VITE_SUPABASE_URL: supabaseUrl,
      VITE_SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
    },
  },
});
