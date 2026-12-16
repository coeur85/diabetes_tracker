import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/Button';
import { OfflineHint } from '../../components/ui/OfflineHint';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LinkButton } from '../../components/ui/LinkButton';
import { ListSkeleton } from '../../components/ui/ListSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/useToast';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import { toUserMessage } from '../../lib/errors';
import { safeReturnPath } from '../../lib/navigation';
import { GlucoseForm } from './GlucoseForm';
import { useDeleteGlucose, useGlucoseReading, useUpdateGlucose } from './hooks';
import { glucoseValueText, toGlucoseInput, type GlucoseFormValues } from './schema';

export default function GlucoseEditPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const from = safeReturnPath(params.get('from'), '/glucose');
  const reading = useGlucoseReading(id);
  const update = useUpdateGlucose(id);
  const remove = useDeleteGlucose(id);
  const online = useOnlineStatus();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const header = <PageHeader title="Edit reading" backTo={from} />;
  let content;

  if (reading.isPending) {
    content = <ListSkeleton rows={3} />;
  } else if (reading.isError) {
    content = <ErrorState onRetry={() => void reading.refetch()} />;
  } else if (!reading.data) {
    content = (
      <EmptyState
        title="Reading not found."
        description="It may have been deleted."
        action={<LinkButton to="/glucose">Back to readings</LinkButton>}
      />
    );
  } else {
    const record = reading.data;
    // Show and keep the record's own zone, not the device's.
    const timeZone = record.time_zone;
    const save = async (values: GlucoseFormValues) => {
      await update.mutateAsync(toGlucoseInput(values, timeZone));
      toast.show('Reading updated');
      void navigate(from);
    };
    const confirmDelete = async () => {
      setDeleteError(null);
      try {
        await remove.mutateAsync();
        toast.show('Reading deleted');
        void navigate(from);
      } catch (error) {
        setConfirming(false);
        setDeleteError(toUserMessage(error));
      }
    };
    content = (
      <>
        <GlucoseForm
          key={record.id}
          initialValues={{
            unit: record.unit,
            value: glucoseValueText(record.value, record.unit),
            ...zonedDateParts(record.occurred_at, timeZone),
          }}
          timeZone={timeZone}
          timeHint={
            timeZone === currentTimeZone()
              ? undefined
              : `Time shown in ${timeZone}, where it was recorded.`
          }
          onSubmit={save}
        />
        <hr className="border-hairline" />
        {deleteError ? (
          <p role="alert" className="text-error">
            {deleteError}
          </p>
        ) : null}
        <Button variant="danger" disabled={!online} onClick={() => setConfirming(true)}>
          Delete reading
        </Button>
        <OfflineHint />
        <ConfirmDialog
          open={confirming}
          title="Delete this reading?"
          message="This can't be undone."
          confirmLabel="Delete"
          destructive
          busy={remove.isPending}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setConfirming(false)}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {header}
      {content}
    </div>
  );
}
