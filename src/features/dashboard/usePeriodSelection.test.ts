import { SELECTION_KEY, readSelection } from './usePeriodSelection';

const DEFAULT = { option: '36h', edited: null };

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readSelection', () => {
  it('defaults to 36 hours with no stored choice', () => {
    expect(readSelection()).toEqual(DEFAULT);
  });

  it('reads a stored option and edited range', () => {
    sessionStorage.setItem(
      SELECTION_KEY,
      JSON.stringify({ option: 'custom', edited: { from: '2026-12-01', to: '2026-12-07' } }),
    );
    expect(readSelection()).toEqual({
      option: 'custom',
      edited: { from: '2026-12-01', to: '2026-12-07' },
    });
  });

  it('falls back to the default for malformed or unknown values', () => {
    sessionStorage.setItem(SELECTION_KEY, '{not json');
    expect(readSelection()).toEqual(DEFAULT);
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '3y' }));
    expect(readSelection()).toEqual(DEFAULT);
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify({ option: '1w', edited: { from: 1 } }));
    expect(readSelection()).toEqual({ option: '1w', edited: null });
  });

  it('falls back to the default when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readSelection()).toEqual(DEFAULT);
  });
});
