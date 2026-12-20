import { useState } from 'react';
import { currentTimeZone, zonedDateParts } from '../../lib/datetime';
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

const DEFAULT_SELECTION: PeriodSelection = { option: DEFAULT_PERIOD, edited: null };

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
 * The stored selection, or the default when there is none, it is malformed or storage is unavailable.
 * `today` is the device's local date.
 */
export function readSelection(
  today = zonedDateParts(new Date().toISOString(), currentTimeZone()).date,
): PeriodSelection {
  try {
    const raw = sessionStorage.getItem(SELECTION_KEY);
    if (!raw) return DEFAULT_SELECTION;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!isOption(parsed.option)) return DEFAULT_SELECTION;
    return {
      option: parsed.option,
      edited: isUsableRange(parsed.edited, today) ? parsed.edited : null,
    };
  } catch {
    return DEFAULT_SELECTION;
  }
}

function writeSelection(selection: PeriodSelection): void {
  try {
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify(selection));
  } catch {
    // Private mode or blocked storage: the choice simply isn't remembered.
  }
}

/** Forget the choice, so the next account signed in on this tab starts from the default. */
export function clearSelection(): void {
  try {
    sessionStorage.removeItem(SELECTION_KEY);
  } catch {
    // Storage unavailable: nothing was stored.
  }
}

/**
 * The dashboard's period option and custom range. Only these choices are stored (never records),
 * in sessionStorage, so leaving the dashboard and coming back keeps them until the app is closed.
 */
export function usePeriodSelection() {
  const [selection, setSelection] = useState(() => readSelection());
  const update = (next: PeriodSelection) => {
    setSelection(next);
    writeSelection(next);
  };
  return {
    option: selection.option,
    edited: selection.edited,
    setOption: (option: PeriodOption) => update({ ...selection, option }),
    setEdited: (edited: CustomRange) => update({ ...selection, edited }),
  };
}
