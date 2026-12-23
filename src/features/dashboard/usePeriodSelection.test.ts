import { act, renderHook } from '@testing-library/react';
import {
  LAST_OPTION_KEY,
  SELECTION_KEY,
  clearSelection,
  readSelection,
  usePeriodSelection,
} from './usePeriodSelection';

const TODAY = '2026-12-20';

const DEFAULT = { option: '36h', edited: null };

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readSelection', () => {
  it('defaults to 36 hours with no stored choice', () => {
    expect(readSelection(TODAY)).toEqual(DEFAULT);
  });

  it('reads a stored option and edited range', () => {
    sessionStorage.setItem(
      SELECTION_KEY,
      JSON.stringify({ option: 'custom', edited: { from: '2026-12-01', to: '2026-12-07' } }),
    );
    expect(readSelection(TODAY)).toEqual({
      option: 'custom',
      edited: { from: '2026-12-01', to: '2026-12-07' },
    });
  });

  it('falls back to the default for malformed or unknown values', () => {
    sessionStorage.setItem(SELECTION_KEY, '{not json');
    expect(readSelection(TODAY)).toEqual(DEFAULT);
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '3y' }));
    expect(readSelection(TODAY)).toEqual(DEFAULT);
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '1w', edited: { from: 1 } }));
    expect(readSelection(TODAY)).toEqual({ option: '1w', edited: null });
  });

  it('drops an unfinished or out-of-range edit but keeps the option', () => {
    for (const edited of [
      { from: '', to: '2026-12-07' },
      { from: '2026-12-08', to: '2026-12-07' },
      { from: '2026-12-01', to: '2026-12-21' },
      { from: '2026-10-01', to: '2026-12-07' },
    ]) {
      sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: 'custom', edited }));
      expect(readSelection(TODAY)).toEqual({ option: 'custom', edited: null });
    }
  });

  it('falls back to the default when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readSelection(TODAY)).toEqual(DEFAULT);
  });
});

describe('reopening the app', () => {
  // Closing the app drops sessionStorage and keeps localStorage.
  const closeApp = () => sessionStorage.clear();

  it('starts from the last rolling option chosen', () => {
    const { result } = renderHook(() => usePeriodSelection());
    act(() => result.current.setOption('1w'));
    closeApp();
    expect(readSelection(TODAY)).toEqual({ option: '1w', edited: null });
  });

  it('does not remember Period or its dates, keeping the rolling option chosen before it', () => {
    const { result } = renderHook(() => usePeriodSelection());
    act(() => result.current.setOption('24h'));
    act(() => result.current.setOption('custom'));
    act(() => result.current.setEdited({ from: '2026-12-01', to: '2026-12-07' }));
    expect(readSelection(TODAY).option).toBe('custom');
    closeApp();
    expect(readSelection(TODAY)).toEqual({ option: '24h', edited: null });
  });

  it('ignores an unknown or custom stored option', () => {
    for (const value of ['3y', 'custom']) {
      localStorage.setItem(LAST_OPTION_KEY, value);
      expect(readSelection(TODAY)).toEqual(DEFAULT);
    }
  });
});

describe('clearSelection', () => {
  it('forgets the stored choice', () => {
    localStorage.setItem(LAST_OPTION_KEY, '1w');
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '1w', edited: null }));
    clearSelection();
    expect(readSelection(TODAY)).toEqual(DEFAULT);
  });
});
