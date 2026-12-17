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
import { useDeleteInsulin, useInsulinInjection, useUpdateInsulin } from './hooks';
import { InsulinForm } from './InsulinForm';
import { toInsulinInput, type InsulinFormValues } from './schema';

export default function InsulinEditPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const from = safeReturnPath(params.get('from'), '/insulin');
  const injection = useInsulinInjection(id);
  const update = useUpdateInsulin(id);
  const remove = useDeleteInsulin(id);
  const online = useOnlineStatus();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  let content;
  if (injection.isPending) {
    content = <ListSkeleton rows={3} />;
  } else if (injection.isError) {
    content = <ErrorState onRetry={() => void injection.refetch()} />;
  } else if (!injection.data) {
    content = (
      <EmptyState
        title="Injection not found."
        description="It may have been deleted."
        action={
          <LinkButton to="/insulin" tone="insulin">
            Back to injections
          </LinkButton>
        }
      />
    );
  } else {
    const record = injection.data;
    // Show and keep the record's own zone, not the device's.
    const timeZone = record.time_zone;
    const save = async (values: InsulinFormValues) => {
      await update.mutateAsync(toInsulinInput(values, timeZone));
      toast.show('Injection updated');
      void navigate(from);
    };
    const confirmDelete = async () => {
      setDeleteError(null);
      try {
        await remove.mutateAsync();
        toast.show('Injection deleted');
        void navigate(from);
      } catch (error) {
        setConfirming(false);
        setDeleteError(toUserMessage(error));
      }
    };
    content = (
      <>
        <InsulinForm
          key={record.id}
          initialValues={{
            units: record.units === null ? '' : String(record.units),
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
          Delete injection
        </Button>
        <OfflineHint />
        <ConfirmDialog
          open={confirming}
          title="Delete this injection?"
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
      <PageHeader title="Edit injection" backTo={from} />
      {content}
    </div>
  );
}
