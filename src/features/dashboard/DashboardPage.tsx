import { Link } from 'react-router';

/** Temporary placeholder until the dashboard is built (Phase 5). */
export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <h1 className="text-[28px] font-bold">Today</h1>
      <p className="text-ink-muted">Your dashboard will appear here.</p>
      <Link
        to="/settings"
        className="inline-flex h-14 items-center justify-center rounded-xl border-2 border-ink-muted text-[17px] font-bold"
      >
        Settings
      </Link>
    </main>
  );
}
