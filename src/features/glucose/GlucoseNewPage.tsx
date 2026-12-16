import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ListSkeleton } from '../../components/ui/ListSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/useToast';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import { safeReturnPath } from '../../lib/navigation';
import { useSettings } from '../settings/useSettings';
import { GlucoseForm } from './GlucoseForm';
import { useCreateGlucose } from './hooks';
import { toGlucoseInput, type GlucoseFormValues } from './schema';

export default function GlucoseNewPage() {
  const settings = useSettings();
  const create = useCreateGlucose();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [timeZone] = useState(currentTimeZone);
  const [now] = useState(() => zonedDateParts(new Date().toISOString(), timeZone));
  const from = safeReturnPath(params.get('from'), '/glucose');

  async function save(values: GlucoseFormValues) {
    await create.mutateAsync(toGlucoseInput(values, timeZone));
    toast.show('Reading saved');
    void navigate(from);
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <PageHeader title="Add reading" backTo={from} />
      {settings.isPending ? (
        <ListSkeleton rows={3} />
      ) : (
        <GlucoseForm
          // Falls back to mg/dL if settings could not be loaded.
          initialValues={{
            unit: settings.data?.glucose_unit ?? 'mg/dL',
            value: '',
            ...now,
          }}
          timeZone={timeZone}
          onSubmit={save}
        />
      )}
    </main>
  );
}
