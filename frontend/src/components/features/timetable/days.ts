/** Small helpers shared by the timetable and the family homes. */
import type { TimetableEntry } from '../../../services';
import { bellsOf, slotsOf, type DaySlot } from '../../../lib/schoolDay';

const WEEK = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
export const dayName = (day: string) => day[0] + day.slice(1).toLowerCase();

export interface NextDay {
  day: string;
  /** "Tomorrow" or the day's name. */
  name: string;
  slots: DaySlot[];
}

/** The next day after `today` that has lessons. Null when the week is empty. */
export const nextSchoolDay = (entries: TimetableEntry[], today: string): NextDay | null => {
  for (let i = 1; i <= 7; i++) {
    const day = WEEK[(WEEK.indexOf(today) + i) % 7];
    const slots = slotsOf(entries, day);
    if (slots.length) return { day, name: i === 1 ? 'Tomorrow' : dayName(day), slots };
  }
  return null;
};

const minutes = (time: string) => Number(time.split(':')[0]) * 60 + Number(time.split(':')[1]);

export type WeekRow = { kind: 'period'; number: number; start: string; end: string } | { kind: 'break'; name: string; start: string };

/** The rows of a week: each period, with the breaks between them. */
export const weekRows = (entries: TimetableEntry[]): WeekRow[] => {
  const bells = bellsOf(entries);
  return bells.flatMap((bell, i): WeekRow[] => {
    const gap = i ? minutes(bell.start) - minutes(bells[i - 1].end) : 0;
    const period: WeekRow = { kind: 'period', number: entries.find((e) => e.startTime === bell.start)?.periodNumber ?? i + 1, ...bell };
    return gap >= 10 ? [{ kind: 'break', name: gap >= 30 ? 'Lunch' : 'Break', start: bells[i - 1].end }, period] : [period];
  });
};

export const teacherOf = (entry?: TimetableEntry) => entry?.teacher?.user.name ?? 'No teacher yet';
export const classOf = (entry?: TimetableEntry) => `${entry?.class?.name ?? ''} ${entry?.section?.name ?? ''}`.trim();
