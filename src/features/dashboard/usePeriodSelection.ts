import { useState } from 'react';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
import { useSettings, useUpdateDashboardPeriod } from '../settings/useSettings';
import {
  DEFAULT_PERIOD,
  PERIOD_OPTIONS,
  validateCustomRange,
  type CustomRange,
  type PeriodOption,
} from './period';

/** sessionStorage key: the dashboard's period choice, kept until the app (tab) is closed. */
export const SELECTION_KEY = 'dashboard-period';

export interface PeriodSelection {
  option: PeriodOption;
  /** The custom range as edited, or null while it should follow the default (the week ending today). */
  edited: CustomRange | null;
}

function isOption(value: unknown): value is PeriodOption {
  return PERIOD_OPTIONS.some((o) => o.value === value);
}

function isRange(value: unknown): value is CustomRange {
  if (typeof value !== 'object' || value === null) return false;
  const { from, to } = value as Record<string, unknown>;
  return typeof from === 'string' && typeof to === 'string';
}

/** A range that can be shown; an unfinished edit (e.g. a cleared date) falls back to the default range. */
function isUsableRange(value: unknown, today: string): value is CustomRange {
  return isRange(value) && Object.keys(validateCustomRange(value, today)).length === 0;
}

/**
 * This session's selection, or null when there is none, it is malformed or storage is unavailable.
 * `today` is the device's local date.
 */
export function readSelection(
  today = zonedDateParts(new Date().toISOString(), currentTimeZone()).date,
): PeriodSelection | null {
  try {
    const raw = sessionStorage.getItem(SELECTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!isOption(parsed.option)) return null;
    return {
      option: parsed.option,
      edited: isUsableRange(parsed.edited, today) ? parsed.edited : null,
    };
  } catch {
    return null;
  }
}

function writeSelection(selection: PeriodSelection): void {
  try {
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify(selection));
  } catch {
    // Private mode or blocked storage: the choice simply isn't remembered.
  }
}

/** Forget the choice, so the next account signed in on this tab starts from its own saved period. */
export function clearSelection(): void {
  try {
    sessionStorage.removeItem(SELECTION_KEY);
  } catch {
    // Storage unavailable: nothing was stored.
  }
}

/**
 * The dashboard's period option and custom range. Only these choices are stored, never records.
 * sessionStorage keeps both until the app is closed, so leaving the dashboard and coming back
 * restores them. The last rolling option is also saved on the account (user_settings), which a
 * newly opened app starts from; a custom range is not.
 */
export function usePeriodSelection() {
  const settings = useSettings();
  const savePeriod = useUpdateDashboardPeriod();
  // Null until something is chosen in this session: the account's saved period applies.
  const [selection, setSelection] = useState(() => readSelection());
  const option: PeriodOption =
    selection?.option ?? settings.data?.dashboard_period ?? DEFAULT_PERIOD;
  const edited = selection?.edited ?? null;
  const update = (next: PeriodSelection) => {
    setSelection(next);
    writeSelection(next);
  };
  return {
    option,
    edited,
    /**
     * The saved period is loading for the first time, so `option` may change: don't fetch records
     * for it yet. Not for later attempts: after a failure the chart's own useSettings retries on
     * mount, and hiding the chart again would repeat that endlessly.
     */
    isPending: selection === null && settings.isPending && !settings.isFetched,
    setOption: (next: PeriodOption) => {
      update({ option: next, edited });
      // If saving fails (e.g. offline) the choice still holds for this session, so no error is shown.
      if (next !== 'custom') savePeriod.mutate(next);
    },
    setEdited: (range: CustomRange) => update({ option, edited: range }),
  };
}
