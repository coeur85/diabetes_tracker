import { SELECTION_KEY, clearSelection, readSelection } from './usePeriodSelection';

const TODAY = '2026-12-20';

const DEFAULT = { option: '36h', edited: null };

beforeEach(() => {
  sessionStorage.clear();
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

describe('clearSelection', () => {
  it('forgets the stored choice', () => {
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '1w', edited: null }));
    clearSelection();
    expect(readSelection(TODAY)).toEqual(DEFAULT);
  });
});
