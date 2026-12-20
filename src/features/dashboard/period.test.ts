import {
  DEFAULT_PERIOD,
  PERIOD_OPTIONS,
  defaultCustomRange,
  resolvePeriod,
  rollingFetchRange,
  rollingWindow,
  spansDays,
  validateCustomRange,
} from './period';

const TODAY = '2026-12-20';

describe('PERIOD_OPTIONS', () => {
  it('lists the five options, defaulting to 36 hours', () => {
    expect(PERIOD_OPTIONS.map((o) => o.label)).toEqual([
      '24 hours',
      '36 hours',
      '2 days',
      '1 week',
      'Period',
    ]);
    expect(DEFAULT_PERIOD).toBe('36h');
  });
});

describe('rollingWindow', () => {
  it('covers the last hours up to now', () => {
    expect(rollingWindow(36, new Date('2026-01-16T12:00:00Z'))).toEqual({
      start: '2026-01-15T00:00:00.000Z',
      end: '2026-01-16T12:00:00.000Z',
    });
  });
});

describe('rollingFetchRange', () => {
  it('starts on the hour before the window and reaches past now', () => {
    expect(rollingFetchRange(36, new Date('2026-01-16T12:34:56Z'))).toEqual({
      start: '2026-01-15T00:00:00.000Z',
      // 37 hours on, plus the 10-minute future-entry tolerance.
      end: '2026-01-16T13:10:00.000Z',
    });
    expect(rollingFetchRange(168, new Date('2026-01-16T12:34:56Z')).start).toBe(
      '2026-01-09T12:00:00.000Z',
    );
  });

  it('keeps the same range (and query key) within the hour', () => {
    const early = rollingFetchRange(24, new Date('2026-01-16T12:00:00Z'));
    const late = rollingFetchRange(24, new Date('2026-01-16T12:59:59Z'));
    expect(late).toEqual(early);
    expect(new Date(late.end).getTime()).toBeGreaterThan(Date.parse('2026-01-16T12:59:59Z'));
  });
});

describe('defaultCustomRange', () => {
  it('is the last 7 days, today included', () => {
    expect(defaultCustomRange(TODAY)).toEqual({ from: '2026-12-14', to: TODAY });
  });
});

describe('validateCustomRange', () => {
  it('accepts a valid range, including a single day and exactly 31 days', () => {
    expect(validateCustomRange({ from: '2026-12-14', to: TODAY }, TODAY)).toEqual({});
    expect(validateCustomRange({ from: TODAY, to: TODAY }, TODAY)).toEqual({});
    expect(validateCustomRange({ from: '2026-11-20', to: TODAY }, TODAY)).toEqual({});
  });

  it('asks for a start and an end date', () => {
    expect(validateCustomRange({ from: '', to: '2026-02-30' }, TODAY)).toEqual({
      from: 'Enter a start date',
      to: 'Enter an end date',
    });
  });

  it('rejects a start before 2000, and an end in the future', () => {
    expect(validateCustomRange({ from: '1999-12-31', to: TODAY }, TODAY).from).toBe(
      'The start date is too far in the past',
    );
    expect(validateCustomRange({ from: TODAY, to: '2026-12-21' }, TODAY).to).toBe(
      'The end date cannot be in the future',
    );
  });

  it('rejects a start after the end', () => {
    expect(validateCustomRange({ from: '2026-12-15', to: '2026-12-14' }, TODAY).from).toBe(
      'The start date must be on or before the end date',
    );
  });

  it('rejects more than 31 days', () => {
    expect(validateCustomRange({ from: '2026-11-19', to: TODAY }, TODAY).from).toBe(
      'Choose up to 31 days',
    );
  });
});

describe('resolvePeriod', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  const custom = { from: '2026-12-14', to: '2026-12-20' };

  it('resolves a rolling option', () => {
    expect(resolvePeriod('2d', custom, now, 'UTC')).toMatchObject({
      id: '2d',
      rolling: true,
      title: 'Last 2 days',
      phrase: 'last 2 days',
      window: rollingWindow(48, now),
      fetch: rollingFetchRange(48, now),
    });
    expect(resolvePeriod('1w', custom, now, 'UTC')?.title).toBe('Last week');
  });

  it('resolves a custom range to whole local days, shown and fetched alike', () => {
    expect(resolvePeriod('custom', custom, now, 'UTC', 'en-GB')).toMatchObject({
      id: 'custom',
      rolling: false,
      title: '14 Dec – 20 Dec',
      window: { start: '2026-12-14T00:00:00.000Z', end: '2026-12-21T00:00:00.000Z' },
      fetch: { start: '2026-12-14T00:00:00.000Z', end: '2026-12-21T00:00:00.000Z' },
    });
    expect(resolvePeriod('custom', custom, now, 'Europe/Berlin', 'en-GB')?.window.start).toBe(
      '2026-12-13T23:00:00.000Z',
    );
    const single = { from: '2026-12-20', to: '2026-12-20' };
    expect(resolvePeriod('custom', single, now, 'UTC', 'en-GB')?.title).toBe('20 Dec');
  });

  it('is null for an invalid custom range', () => {
    const backwards = { from: '2026-12-21', to: '2026-12-20' };
    expect(resolvePeriod('custom', backwards, now, 'UTC')).toBeNull();
    expect(resolvePeriod('custom', { from: '', to: '2026-12-20' }, now, 'UTC')).toBeNull();
  });
});

describe('spansDays', () => {
  it('is true when the window touches more than one local day', () => {
    const overnight = { start: '2026-12-19T20:00:00.000Z', end: '2026-12-20T02:00:00.000Z' };
    const wholeDay = { start: '2026-12-20T00:00:00.000Z', end: '2026-12-21T00:00:00.000Z' };
    expect(spansDays(overnight, 'UTC')).toBe(true);
    expect(spansDays(wholeDay, 'UTC')).toBe(false);
    // The same instants straddle midnight in Berlin.
    expect(spansDays(wholeDay, 'Europe/Berlin')).toBe(true);
  });
});
