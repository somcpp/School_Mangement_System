import { describe, expect, it } from 'vitest';
import { dayKey, daysUntil, fromToday } from './dates';

describe('dates', () => {
  it('uses the day in India, not in UTC', () => {
    expect(dayKey('2027-01-04T20:00:00Z')).toBe('2027-01-05');
  });
  it('counts whole days from today', () => {
    expect(daysUntil('2027-01-15T00:00:00Z', '2027-01-04')).toBe(11);
    expect(fromToday('2027-01-05', '2027-01-04')).toBe('tomorrow');
    expect(fromToday('2026-12-31', '2027-01-04')).toBe('4 days ago');
  });
});
