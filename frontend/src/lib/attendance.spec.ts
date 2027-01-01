import { describe, expect, it } from 'vitest';
import { dayText, daysToCatchUp, daysToSpare, standing } from './attendance';

describe('what a percentage means', () => {
  it('counts the days that can still be missed', () => {
    expect(daysToSpare(60, 60)).toBe(20); // 60 of 80 is exactly 75%
    expect(daysToSpare(75, 100)).toBe(0);
    expect(standing(75, 100)).toMatch(/one more missed day/i);
  });
  it('counts the days needed to get back to 75%', () => {
    expect(daysToCatchUp(1, 4)).toBe(8); // 9 of 12
    expect(standing(1, 4, 'Asha')).toMatch(/^8 more days.*brings Asha back/);
  });
  it('reads a school date as that day, wherever the browser is', () => {
    expect(dayText('2027-01-01T00:00:00.000Z', { day: 'numeric', month: 'long' })).toBe('1 January');
  });
});
