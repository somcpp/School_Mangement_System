/**
 * @file attendance.ts
 * @description How attendance is shown: a word, a letter and a colour for each status, and what a
 * percentage means for the days ahead. Percentages themselves come from the server.
 */
import type { AttendanceStatus } from '../types';
import type { Tone } from './tones';

/** Needed to sit the board exams. */
export const NEEDED = 75;

export const STATUS: Record<AttendanceStatus, { name: string; tone: Tone }> = {
  PRESENT: { name: 'Present', tone: 'second' },
  LATE: { name: 'Late', tone: 'amber' },
  HALF_DAY: { name: 'Half day', tone: 'sky' },
  ABSENT: { name: 'Absent', tone: 'risk' },
  EXCUSED: { name: 'On leave', tone: 'leaf' },
};

/** How a class looks in a grid or a month: good, fair, or wants a look. */
export const rateTone = (rate: number): Tone => (rate >= 95 ? 'deep' : rate >= 90 ? 'second' : 'accent');
export const RATE_KEY: { name: string; tone: Tone }[] = [
  { name: '95% and above', tone: 'deep' },
  { name: '90 to 94%', tone: 'second' },
  { name: 'Below 90%', tone: 'accent' },
];

/** Whole days that can still be missed before dropping below the line. */
export const daysToSpare = (attended: number, total: number) => Math.max(0, Math.floor(attended / (NEEDED / 100) - total + 1e-9));

/** Days in a row that bring someone back up to the line. */
export const daysToCatchUp = (attended: number, total: number) =>
  Math.max(0, Math.ceil(((NEEDED / 100) * total - attended) / (1 - NEEDED / 100) - 1e-9));

/** What the percentage means, in one sentence. */
export const standing = (attended: number, total: number, who = 'You') => {
  const can = `${who} can`;
  const days = (n: number) => `${n} more ${n === 1 ? 'day' : 'days'}`;
  if (attended / total < NEEDED / 100) {
    return `${days(daysToCatchUp(attended, total))} in school without a break ${who === 'You' ? 'brings you' : `brings ${who}`} back to ${NEEDED}%.`;
  }
  const spare = daysToSpare(attended, total);
  return spare === 0 ? `One more missed day would go below ${NEEDED}%.` : `${can} miss ${days(spare)} and still have the ${NEEDED}% needed.`;
};

/** A school date, written plainly. Dates have no time, so they are read in UTC. */
export const dayText = (date: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric' }) =>
  new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' });
