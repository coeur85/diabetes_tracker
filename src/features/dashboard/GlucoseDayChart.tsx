import { currentTimeZone, formatTimeInZone, localDayRange } from '../../lib/datetime';
import type { GlucoseReading } from '../glucose/api';
import { glucoseValueText } from '../glucose/schema';
import { useSettings } from '../settings/useSettings';
import {
  chooseUnit,
  dayFraction,
  dayTicks,
  plotPoints,
  splitByUnit,
  xAt,
  yAt,
  yScale,
  type ChartGeometry,
} from './chart';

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

interface GlucoseDayChartProps {
  /** Today's readings (already fetched for the Today log); undefined while loading or on error. */
  readings: readonly GlucoseReading[] | undefined;
  isPending: boolean;
  now: Date;
}

/**
 * Today's glucose as a line over the device-zone day, 00:00 to 24:00. Only readings in the
 * user's unit are drawn; readings in the other unit are counted, never converted.
 */
export function GlucoseDayChart({ readings, isPending, now }: GlucoseDayChartProps) {
  const settings = useSettings();

  if (isPending || settings.isPending) {
    return (
      <div
        role="status"
        aria-label="Loading glucose chart"
        className={`${ASPECT} w-full animate-pulse rounded-xl bg-hairline`}
      />
    );
  }
  // The Today log below already shows the error for today's data.
  if (!readings) return null;

  const g = GEOMETRY;
  const timeZone = currentTimeZone();
  const range = localDayRange(now, timeZone);
  const unit = chooseUnit(settings.data?.glucose_unit, readings);
  const { plotted, hiddenCount, hiddenUnit } = splitByUnit(readings, unit);
  const scale = yScale(
    plotted.map((r) => r.value),
    unit,
  );
  const points = plotPoints(plotted, range, scale, g);
  const ticks = dayTicks(range, timeZone);
  const nowX = xAt(dayFraction(now.toISOString(), range), g);
  const plotRight = g.width - g.right;
  const plotBottom = g.height - g.bottom;

  const label = summaryLabel(plotted, unit);

  return (
    <section aria-label="Glucose today" className="flex flex-col gap-1">
      <p className="text-[17px] text-ink-muted">{unit}</p>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${g.width} ${g.height}`}
        className="h-auto w-full"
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
          {ticks.map((tick, index) => (
            <text
              key={index}
              x={xAt(tick.fraction, g)}
              y={g.height - 8}
              textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}
              fontSize="14"
              className="tabular fill-ink-muted"
            >
              {tick.label}
            </text>
          ))}
          <line
            x1={nowX}
            x2={nowX}
            y1={g.top}
            y2={plotBottom}
            strokeDasharray="3 4"
            className="stroke-ink-muted"
          />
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
          {points.map((p) => (
            <circle key={p.id} cx={p.x} cy={p.y} r="4" className="fill-glucose" />
          ))}
          {points.length === 0 ? (
            <text
              x={(g.left + plotRight) / 2}
              y={(g.top + plotBottom) / 2}
              textAnchor="middle"
              fontSize="16"
              className="fill-ink-muted"
            >
              No readings today
            </text>
          ) : null}
        </g>
      </svg>
      {hiddenCount > 0 ? (
        <p className="text-[15px] text-ink-muted">
          {hiddenCount === 1 ? '1 reading' : `${hiddenCount} readings`} in {hiddenUnit} not shown
        </p>
      ) : null}
    </section>
  );
}

/** e.g. "Glucose today: 3 readings in mg/dL, lowest 95, highest 180, latest 142 at 1:30 PM". */
function summaryLabel(plotted: readonly GlucoseReading[], unit: string): string {
  const latest = plotted.at(-1);
  if (!latest) return `Glucose today: no readings in ${unit}`;
  const values = plotted.map((r) => r.value);
  const text = (value: number) => glucoseValueText(value, latest.unit);
  const count = plotted.length === 1 ? '1 reading' : `${plotted.length} readings`;
  const time = formatTimeInZone(latest.occurred_at, latest.time_zone);
  return `Glucose today: ${count} in ${unit}, lowest ${text(Math.min(...values))}, highest ${text(Math.max(...values))}, latest ${text(latest.value)} at ${time}`;
}
