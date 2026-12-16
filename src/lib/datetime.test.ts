import { describe, expect, it } from 'vitest';
import { combineDateTime, currentTimeZone, formatInZone, localDayRange } from './datetime';

describe('localDayRange', () => {
  it('returns UTC bounds for a Cairo day (UTC+2 in winter)', () => {
    const r = localDayRange(new Date('2026-01-15T10:00:00Z'), 'Africa/Cairo');
    expect(r.start).toBe('2026-01-14T22:00:00.000Z');
    expect(r.end).toBe('2026-01-15T22:00:00.000Z');
  });

  it('uses the zone, not UTC, to pick the day', () => {
    // 23:30 UTC on the 15th is already the 16th in Cairo.
    const r = localDayRange(new Date('2026-01-15T23:30:00Z'), 'Africa/Cairo');
    expect(r.start).toBe('2026-01-15T22:00:00.000Z');
  });

  it('handles New York spring-forward day (23 hours)', () => {
    const r = localDayRange(new Date('2026-03-08T15:00:00Z'), 'America/New_York');
    expect(r.start).toBe('2026-03-08T05:00:00.000Z');
    expect(r.end).toBe('2026-03-09T04:00:00.000Z');
  });

  it('handles New York fall-back day (25 hours)', () => {
    const r = localDayRange(new Date('2026-11-01T15:00:00Z'), 'America/New_York');
    expect(r.start).toBe('2026-11-01T04:00:00.000Z');
    expect(r.end).toBe('2026-11-02T05:00:00.000Z');
  });
});

describe('combineDateTime', () => {
  it('converts Cairo wall time to UTC', () => {
    expect(combineDateTime('2026-01-15', '08:00', 'Africa/Cairo')).toBe('2026-01-15T06:00:00.000Z');
  });

  it('respects daylight saving in New York', () => {
    expect(combineDateTime('2026-01-15', '08:00', 'America/New_York')).toBe(
      '2026-01-15T13:00:00.000Z',
    );
    expect(combineDateTime('2026-07-15', '08:00', 'America/New_York')).toBe(
      '2026-07-15T12:00:00.000Z',
    );
  });

  it('rejects malformed input', () => {
    expect(() => combineDateTime('15/01/2026', '08:00', 'UTC')).toThrow();
    expect(() => combineDateTime('2026-01-15', '8am', 'UTC')).toThrow();
  });
});

describe('formatInZone', () => {
  it('shows the same instant in the requested zone', () => {
    const iso = '2026-01-15T06:00:00.000Z';
    expect(formatInZone(iso, 'Africa/Cairo', 'en-US')).toContain('8:00');
    expect(formatInZone(iso, 'America/New_York', 'en-US')).toContain('1:00');
  });
});

describe('currentTimeZone', () => {
  it('returns a non-empty IANA zone name', () => {
    expect(currentTimeZone().length).toBeGreaterThan(0);
  });
});
