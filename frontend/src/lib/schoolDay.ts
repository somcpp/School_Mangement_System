/**
 * @file schoolDay.ts
 * @description Turns timetable rows into one school day: lessons in order, breaks between them,
 * and which one is on now. All times are Indian time, written "HH:MM".
 */
import type { TimetableEntry, WeeklyTimetable } from '../services/timetable.service';

export interface DaySlot {
  id: string;
  kind: 'lesson' | 'break' | 'free';
  title: string;
  start: string;
  end: string;
  entry?: TimetableEntry;
}

const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

export const lengthOf = (slot: { start: string; end: string }) => minutes(slot.end) - minutes(slot.start);

/** "13:05" becomes "1:05". School hours never need am or pm. */
export const clock = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`;
};

/** Now in India: the day name and "HH:MM". */
export const nowInIndia = (at = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { day: get('weekday').toUpperCase(), time: `${get('hour')}:${get('minute')}` };
};

/** The API groups a week by day; most helpers here want one list. */
export const flatWeek = (week?: WeeklyTimetable): TimetableEntry[] => Object.values(week ?? {}).flatMap((day) => day ?? []);

/** Lessons of one day with the breaks between them. `bells` adds the periods a teacher has free. */
export const slotsOf = (entries: TimetableEntry[], day: string, bells: { start: string; end: string }[] = []): DaySlot[] => {
  const lessons: DaySlot[] = entries
    .filter((e) => e.dayOfWeek === day)
    .map((e) => ({ id: e.id, kind: 'lesson', title: e.subject?.name ?? 'Lesson', start: e.startTime, end: e.endTime, entry: e }));
  const taken = new Set(lessons.map((l) => l.start));
  const free: DaySlot[] = lessons.length
    ? bells.filter((b) => !taken.has(b.start)).map((b) => ({ id: `free-${b.start}`, kind: 'free', title: 'Free', ...b }))
    : [];
  const all = [...lessons, ...free].sort((a, b) => minutes(a.start) - minutes(b.start));
  return all.flatMap((slot, i) => {
    const before = all[i - 1];
    const gap = before ? minutes(slot.start) - minutes(before.end) : 0;
    return gap >= 10
      ? [{ id: `break-${before.end}`, kind: 'break' as const, title: gap >= 30 ? 'Lunch' : 'Break', start: before.end, end: slot.start }, slot]
      : [slot];
  });
};

/** Every different period in a set of timetable rows, in order. */
export const bellsOf = (entries: TimetableEntry[]) =>
  [...new Map(entries.map((e) => [e.startTime, { start: e.startTime, end: e.endTime }])).values()].sort((a, b) => minutes(a.start) - minutes(b.start));

export interface DayPosition {
  /** The slot on now, if the day is running. */
  current?: DaySlot;
  /** The next lesson today. */
  next?: DaySlot;
  minutesLeft: number;
  /** 0 to 100 through the current slot. */
  progress: number;
  phase: 'before' | 'during' | 'after' | 'none';
}

export const positionIn = (slots: DaySlot[], time: string): DayPosition => {
  if (!slots.length) return { minutesLeft: 0, progress: 0, phase: 'none' };
  const t = minutes(time);
  const current = slots.find((s) => t >= minutes(s.start) && t < minutes(s.end));
  const next = slots.find((s) => s.kind === 'lesson' && minutes(s.start) > t);
  const phase = t < minutes(slots[0].start) ? 'before' : t >= minutes(slots[slots.length - 1].end) ? 'after' : 'during';
  const length = current ? minutes(current.end) - minutes(current.start) : 1;
  return {
    current,
    next,
    phase,
    minutesLeft: current ? minutes(current.end) - t : 0,
    progress: current ? ((t - minutes(current.start)) / length) * 100 : 0,
  };
};

export const stateOf = (slot: DaySlot, time: string) =>
  minutes(slot.end) <= minutes(time) ? ('past' as const) : minutes(slot.start) <= minutes(time) ? ('now' as const) : ('next' as const);
