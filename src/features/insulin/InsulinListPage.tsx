import { RecordListView } from '../../components/ui/RecordListView';
import { RecordRow } from '../../components/ui/RecordRow';
import { formatTimeInZone } from '../../lib/datetime';
import { useInsulinList } from './hooks';
import { formatUnits } from './schema';

export default function InsulinListPage() {
  const query = useInsulinList();
  return (
    <RecordListView
      title="Insulin"
      tone="insulin"
      newPath="/insulin/new"
      addLabel="Add injection"
      emptyTitle="No injections yet."
      emptyDescription="Add your first injection."
      query={query}
      getKey={(r) => r.id}
      getOccurredAt={(r) => r.occurred_at}
      getTimeZone={(r) => r.time_zone}
      renderRow={(r) => (
        <RecordRow
          to={`/insulin/${r.id}`}
          tone="insulin"
          time={formatTimeInZone(r.occurred_at, r.time_zone)}
        >
          <span className="tabular text-[20px] font-bold">
            {r.units === null ? 'Injection' : formatUnits(r.units)}
          </span>
        </RecordRow>
      )}
    />
  );
}
