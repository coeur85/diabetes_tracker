import { RecordListView } from '../../components/ui/RecordListView';
import { RecordRow } from '../../components/ui/RecordRow';
import { formatTimeInZone } from '../../lib/datetime';
import { useGlucoseList } from './hooks';
import { formatGlucose } from './schema';

export default function GlucoseListPage() {
  const query = useGlucoseList();
  return (
    <RecordListView
      title="Glucose"
      tone="glucose"
      newPath="/glucose/new"
      addLabel="Add reading"
      emptyTitle="No readings yet."
      emptyDescription="Add your first reading."
      query={query}
      getKey={(r) => r.id}
      getOccurredAt={(r) => r.occurred_at}
      getTimeZone={(r) => r.time_zone}
      renderRow={(r) => (
        <RecordRow
          to={`/glucose/${r.id}`}
          tone="glucose"
          time={formatTimeInZone(r.occurred_at, r.time_zone)}
        >
          <span className="tabular text-[20px] font-bold">{formatGlucose(r.value, r.unit)}</span>
        </RecordRow>
      )}
    />
  );
}
