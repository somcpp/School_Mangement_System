/** Dates as people say them, always in Indian time. */
import { todayInIndia } from './utils';

const say = (date: string | Date, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString('en-IN', { ...options, timeZone: 'Asia/Kolkata' });

/** "15 Jan" */
export const dayMonth = (date: string | Date) => say(date, { day: 'numeric', month: 'short' });
/** "15 January" */
export const longDay = (date: string | Date) => say(date, { day: 'numeric', month: 'long' });
/** "15 Jan 2027" */
export const fullDate = (date: string | Date) => say(date, { day: 'numeric', month: 'short', year: 'numeric' });
/** "Friday, 15 January" */
export const weekdayDate = (date: string | Date) => say(date, { weekday: 'long', day: 'numeric', month: 'long' });

/** YYYY-MM-DD of a moment in India. */
export const dayKey = (date: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(date));

/** Whole days from today. Negative when it has passed. */
export const daysUntil = (date: string | Date, today = todayInIndia()) =>
  Math.round((Date.parse(dayKey(date)) - Date.parse(today)) / 86_400_000);

/** "today", "tomorrow", "in 5 days" or "3 days ago" */
export const fromToday = (date: string | Date, today = todayInIndia()) => {
  const days = daysUntil(date, today);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
};
