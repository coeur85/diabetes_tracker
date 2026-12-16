import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { getSupabase } from '../../lib/supabase';
import { toUserMessage } from '../../lib/errors';
import { useSettings, useUpdateGlucoseUnit, type GlucoseUnit } from './useSettings';

const UNIT_OPTIONS = [
  { value: 'mg/dL', label: 'mg/dL' },
  { value: 'mmol/L', label: 'mmol/L' },
] as const satisfies readonly { value: GlucoseUnit; label: string }[];

export default function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const settings = useSettings();
  const updateUnit = useUpdateGlucoseUnit();
  const [loggingOut, setLoggingOut] = useState(false);

  const logOut = async () => {
    setLoggingOut(true);
    try {
      await getSupabase().auth.signOut();
    } finally {
      queryClient.clear();
      await navigate('/login', { replace: true });
    }
  };

  const error = settings.error ?? updateUnit.error;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4">
      <Link to="/" className="text-[17px] font-medium underline">
        Back
      </Link>
      <h1 className="text-[28px] font-bold">Settings</h1>

      <section className="flex flex-col gap-2" aria-labelledby="unit-heading">
        <h2 id="unit-heading" className="text-[20px] font-bold">
          Glucose unit
        </h2>
        {settings.isPending ? (
          <p className="text-ink-muted">Loading…</p>
        ) : settings.data ? (
          <SegmentedControl
            label="Glucose unit"
            options={UNIT_OPTIONS}
            value={settings.data.glucose_unit}
            onChange={(unit) => updateUnit.mutate(unit)}
            disabled={updateUnit.isPending}
          />
        ) : null}
        <p className="text-[15px] text-ink-muted">
          Used for new readings. Existing readings keep the unit they were recorded in.
        </p>
        {error ? (
          <p role="alert" className="text-[17px] font-medium text-error">
            {toUserMessage(error)}
          </p>
        ) : null}
      </section>

      <Button variant="secondary" onClick={() => void logOut()} loading={loggingOut}>
        Log out
      </Button>
    </main>
  );
}
