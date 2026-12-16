import { LinkButton } from '../../components/ui/LinkButton';

/** Temporary placeholder until the dashboard is built (Phase 5). The links make the features reachable. */
export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <h1 className="text-[28px] font-bold">Today</h1>
      <p className="text-ink-muted">Your dashboard will appear here.</p>
      <LinkButton to="/glucose/new" tone="glucose">
        Add glucose
      </LinkButton>
      <LinkButton to="/insulin/new" tone="insulin">
        Add insulin
      </LinkButton>
      <LinkButton to="/meals/new" tone="meal">
        Add meal
      </LinkButton>
      <hr className="border-hairline" />
      <LinkButton to="/glucose" variant="secondary">
        Glucose readings
      </LinkButton>
      <LinkButton to="/insulin" variant="secondary">
        Insulin injections
      </LinkButton>
      <LinkButton to="/meals" variant="secondary">
        Meals
      </LinkButton>
      <LinkButton to="/settings" variant="secondary">
        Settings
      </LinkButton>
    </main>
  );
}
