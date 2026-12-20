import { useState, type KeyboardEvent } from 'react';
import { ErrorState } from '../../components/ui/ErrorState';
import { currentTimeZone, formatInZone } from '../../lib/datetime';
import type { GlucoseReading } from '../glucose/api';
import { formatGlucose, glucoseValueText } from '../glucose/schema';
import { useSettings } from '../settings/useSettings';
import {
  chooseUnit,
  inWindow,
  plotPoints,
  splitByUnit,
  windowTicks,
  xAt,
  yAt,
  yScale,
  type ChartGeometry,
} from './chart';
import { usePeriodGlucose } from './hooks';
import type { ResolvedPeriod } from './period';

/** Drawn in a 320-wide box that scales to the screen, so text is about 14px on a 320px phone. */
const GEOMETRY: ChartGeometry = {
  width: 320,
  height: 200,
  left: 40,
  right: 16,
  top: 12,
  bottom: 30,
};
const ASPECT = 'aspect-[320/200]';
/** Radius of each point's invisible tap target, in viewBox units (about 40px across on a phone). */
const HIT_RADIUS = 16;

/**
 * Glucose over the selected period as a line; a rolling period ends at "now". Only readings in
 * the user's unit are drawn; readings in the other unit are counted, never converted. Tapping
 * (or focusing and pressing Enter on) a point shows its value and the date and time it was recorded.
 */
export function GlucoseChart({ period }: { period: ResolvedPeriod }) {
  const settings = useSettings();
  const query = usePeriodGlucose(period);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (query.isPending || settings.isPending) {
    return (
      <div
        role="status"
        aria-label="Loading glucose chart"
        className={`${ASPECT} w-full animate-pulse rounded-xl bg-hairline`}
      />
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        message="We could not load the glucose chart. Check your connection and try again."
        onRetry={() => void query.refetch()}
      />
    );
  }

  const g = GEOMETRY;
  const range = period.window;
  const readings = inWindow(query.data, range);
  const unit = chooseUnit(settings.data?.glucose_unit, readings);
  const { plotted, hiddenCount, hiddenUnit } = splitByUnit(readings, unit);
  const scale = yScale(
    plotted.map((r) => r.value),
    unit,
  );
  const points = plotPoints(plotted, range, scale, g);
  const ticks = windowTicks(range, currentTimeZone(), undefined, period.rolling);
  const plotRight = g.width - g.right;
  const plotBottom = g.height - g.bottom;
  // A selected reading that was deleted or slid out of the window is simply no longer selected.
  const selected = plotted.find((r) => r.id === selectedId);
  const selectedPoint = points.find((p) => p.id === selected?.id);

  const toggle = (id: string) => setSelectedId((current) => (current === id ? null : id));
  const onKeyDown = (event: KeyboardEvent, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle(id);
    }
  };

  return (
    <section aria-label={`Glucose, ${period.phrase}`} className="flex flex-col gap-1">
      <p className="text-[17px] text-ink-muted">
        {period.title} · {unit}
      </p>
      <svg
        role="group"
        aria-label={summaryLabel(plotted, unit, period)}
        viewBox={`0 0 ${g.width} ${g.height}`}
        className="h-auto w-full touch-manipulation"
      >
        <g aria-hidden="true">
          {scale.ticks.map((value) => {
            const y = yAt(value, scale, g);
            return (
              <g key={value}>
                <line x1={g.left} x2={plotRight} y1={y} y2={y} className="stroke-hairline" />
                <text
                  x={g.left - 8}
                  y={y}
                  dy="0.35em"
                  textAnchor="end"
                  fontSize="14"
                  className="tabular fill-ink-muted"
                >
                  {glucoseValueText(value, unit)}
                </text>
              </g>
            );
          })}
          {ticks.map((tick) => {
            const x = xAt(tick.fraction, g);
            return (
              <g key={`${tick.fraction}`}>
                {tick.midnight ? (
                  <line
                    x1={x}
                    x2={x}
                    y1={g.top}
                    y2={plotBottom}
                    strokeDasharray="3 4"
                    className="stroke-ink-muted"
                  />
                ) : null}
                <text
                  x={x}
                  y={g.height - 8}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight={tick.midnight ? 'bold' : undefined}
                  className="tabular fill-ink-muted"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}
          {period.rolling ? (
            <text
              x={plotRight}
              y={g.height - 8}
              textAnchor="end"
              fontSize="14"
              className="fill-ink-muted"
            >
              Now
            </text>
          ) : null}
          {points.length > 1 ? (
            <polyline
              points={points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-glucose"
            />
          ) : null}
          {selectedPoint ? (
            <line
              x1={selectedPoint.x}
              x2={selectedPoint.x}
              y1={selectedPoint.y}
              y2={plotBottom}
              strokeWidth="1.5"
              className="stroke-glucose"
            />
          ) : null}
          {points.map((p) => (
            <circle key={p.id} cx={p.x} cy={p.y} r="4" className="fill-glucose" />
          ))}
          {selectedPoint ? (
            <circle
              cx={selectedPoint.x}
              cy={selectedPoint.y}
              r="7"
              fill="none"
              strokeWidth="2.5"
              className="stroke-ink"
            />
          ) : null}
          {points.length === 0 ? (
            <text
              x={(g.left + plotRight) / 2}
              y={(g.top + plotBottom) / 2}
              textAnchor="middle"
              fontSize="16"
              className="fill-ink-muted"
            >
              No readings in this period
            </text>
          ) : null}
        </g>
        {plotted.map((r, i) => {
          const p = points[i];
          if (!p) return null;
          return (
            <circle
              key={r.id}
              role="button"
              tabIndex={0}
              aria-label={readingLabel(r)}
              aria-pressed={r.id === selected?.id}
              cx={p.x}
              cy={p.y}
              r={HIT_RADIUS}
              fill="transparent"
              className="cursor-pointer outline-none focus-visible:stroke-ink focus-visible:stroke-2"
              onClick={() => toggle(r.id)}
              onKeyDown={(event) => onKeyDown(event, r.id)}
            />
          );
        })}
      </svg>
      {points.length > 0 ? (
        <p aria-live="polite" className="min-h-7 text-[17px]">
          {selected ? (
            <>
              <span className="tabular font-bold">
                {formatGlucose(selected.value, selected.unit)}
              </span>
              <span className="text-ink-muted">
                {' '}
                · {formatInZone(selected.occurred_at, selected.time_zone)}
              </span>
            </>
          ) : (
            <span className="text-ink-muted">Tap a point to see its value and time.</span>
          )}
        </p>
      ) : null}
      {hiddenCount > 0 ? (
        <p className="text-[15px] text-ink-muted">
          {hiddenCount === 1 ? '1 reading' : `${hiddenCount} readings`} in {hiddenUnit} not shown
        </p>
      ) : null}
    </section>
  );
}

/** e.g. "142 mg/dL, Dec 17, 2026, 1:30 PM", in the zone the reading was recorded in. */
function readingLabel(r: GlucoseReading): string {
  return `${formatGlucose(r.value, r.unit)}, ${formatInZone(r.occurred_at, r.time_zone)}`;
}

/** e.g. "Glucose, last 36 hours: 3 readings in mg/dL, lowest 95, highest 180, latest 142 at Dec 17, 2026, 1:30 PM". */
function summaryLabel(
  plotted: readonly GlucoseReading[],
  unit: string,
  period: ResolvedPeriod,
): string {
  const prefix = `Glucose, ${period.phrase}`;
  const latest = plotted.at(-1);
  if (!latest) return `${prefix}: no readings in ${unit}`;
  const values = plotted.map((r) => r.value);
  const text = (value: number) => glucoseValueText(value, latest.unit);
  const count = plotted.length === 1 ? '1 reading' : `${plotted.length} readings`;
  const time = formatInZone(latest.occurred_at, latest.time_zone);
  return `${prefix}: ${count} in ${unit}, lowest ${text(Math.min(...values))}, highest ${text(Math.max(...values))}, latest ${text(latest.value)} at ${time}`;
}
