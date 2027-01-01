import { describe, expect, it } from 'vitest';
import type { TimetableEntry } from '../../../services';
import { nextSchoolDay, weekRows } from './days';

const lesson = (dayOfWeek: string, periodNumber: number, startTime: string, endTime: string) =>
  ({ id: `${dayOfWeek}${startTime}`, dayOfWeek, periodNumber, startTime, endTime, subject: { name: 'Maths', code: 'M' } }) as TimetableEntry;
const week = [lesson('MONDAY', 1, '08:30', '09:15'), lesson('MONDAY', 2, '09:15', '10:00'), lesson('FRIDAY', 3, '10:20', '11:05'), lesson('FRIDAY', 4, '11:45', '12:30')];

describe('the week', () => {
  it('finds the next day with lessons, over a weekend too', () => {
    expect(nextSchoolDay(week, 'FRIDAY')).toMatchObject({ day: 'MONDAY', name: 'Monday' });
    expect(nextSchoolDay(week, 'SUNDAY')?.name).toBe('Tomorrow');
    expect(nextSchoolDay([], 'FRIDAY')).toBeNull();
  });
  it('puts breaks between periods', () => {
    expect(weekRows(week).map((r) => (r.kind === 'break' ? r.name : r.number))).toEqual([1, 2, 'Break', 3, 'Lunch', 4]);
  });
});
