import { SELECTION_KEY, clearSelection, readSelection } from './usePeriodSelection';

const TODAY = '2026-12-20';

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readSelection', () => {
  it('is null with no stored choice', () => {
    expect(readSelection(TODAY)).toBeNull();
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

  it('is null for malformed or unknown values', () => {
    sessionStorage.setItem(SELECTION_KEY, '{not json');
    expect(readSelection(TODAY)).toBeNull();
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '3y' }));
    expect(readSelection(TODAY)).toBeNull();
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

  it('is null when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readSelection(TODAY)).toBeNull();
  });
});

describe('clearSelection', () => {
  it('forgets the stored choice', () => {
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '1w', edited: null }));
    clearSelection();
    expect(readSelection(TODAY)).toBeNull();
  });
});
