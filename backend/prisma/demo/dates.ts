/**
 * @file dates.ts
 * @description School dates for the demo data, in Indian time. Each date is midnight UTC of
 * that calendar day, which is how PostgreSQL `date` columns are read and written.
 */
const DAY = 86_400_000;

export const todayInIndia = (now = new Date()) =>
  new Date(now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY);

/** A clock time in India on the given day. */
export const at = (date: Date, time: string) =>
  new Date(`${date.toISOString().slice(0, 10)}T${time}:00+05:30`);

/** The school year starts in April. */
export const schoolYear = (today: Date) => {
  const start = today.getUTCMonth() >= 3 ? today.getUTCFullYear() : today.getUTCFullYear() - 1;
  return {
    start,
    name: `${start}-${start + 1}`,
    /** `month` is 1 to 12. January to March fall in the second calendar year. */
    on: (month: number, day: number) =>
      new Date(Date.UTC(month >= 4 ? start : start + 1, month - 1, day)),
  };
};

const HOLIDAYS = ['08-15', '10-02', '12-25', '01-26'];

export const isSchoolDay = (date: Date) =>
  date.getUTCDay() !== 0 && !HOLIDAYS.includes(date.toISOString().slice(5, 10));

/** The last `count` school days before `today`, oldest first. */
export const schoolDaysBefore = (today: Date, count: number, earliest: Date) => {
  const days: Date[] = [];
  for (let d = addDays(today, -1); days.length < count && d >= earliest; d = addDays(d, -1)) {
    if (isSchoolDay(d)) days.unshift(d);
  }
  return days;
};

/** Same seed, same data: every reset gives the same students and marks. */
export const createRandom = (seed: number) => {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    chance: (p: number) => next() < p,
  };
};

export type Random = ReturnType<typeof createRandom>;
