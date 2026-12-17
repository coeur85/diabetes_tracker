import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/useToast';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import { safeReturnPath } from '../../lib/navigation';
import { useCreateInsulin } from './hooks';
import { InsulinForm } from './InsulinForm';
import { toInsulinInput, type InsulinFormValues } from './schema';

export default function InsulinNewPage() {
  const create = useCreateInsulin();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [timeZone] = useState(currentTimeZone);
  const [initialValues] = useState(() => ({
    units: '',
    ...zonedDateParts(new Date().toISOString(), timeZone),
  }));
  const from = safeReturnPath(params.get('from'), '/insulin');

  async function save(values: InsulinFormValues) {
    await create.mutateAsync(toInsulinInput(values, timeZone));
    toast.show('Injection saved');
    void navigate(from);
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Add injection" backTo={from} />
      <InsulinForm initialValues={initialValues} timeZone={timeZone} onSubmit={save} />
    </div>
  );
}
