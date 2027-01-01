import { describe, expect, it } from 'vitest';
import { attendanceRate } from './attendance.js';

describe('attendanceRate', () => {
  it('counts late as in school and half a day as half', () => {
    expect(attendanceRate([{ status: 'PRESENT', count: 6 }, { status: 'LATE', count: 1 }, { status: 'HALF_DAY', count: 2 }, { status: 'ABSENT', count: 1 }])).toBe(80);
  });
  it('is unknown, not 100%, when nothing was recorded', () => {
    expect(attendanceRate([])).toBeNull();
  });
});
