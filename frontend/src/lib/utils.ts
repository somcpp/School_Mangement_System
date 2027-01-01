/**
 * @file utils.ts
 * @description Production utility functions for the design system.
 * cn() merges conditional class names with Tailwind conflict resolution.
 */

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Combines clsx (conditional class joining) with tailwind-merge (conflict resolution).
 * Usage: cn('px-4 py-2', isActive && 'bg-accent text-on-accent', className)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Today's date in Indian time, as YYYY-MM-DD. */
export const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/** "5 minutes ago" for recent times, a date for older ones. */
export const timeAgo = (iso: string, now = Date.now()): string => {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (Number.isNaN(minutes)) return '';
  if (minutes < 1) return 'Just now';
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (minutes < 60) return say(minutes, 'minute');
  if (minutes < 24 * 60) return say(Math.floor(minutes / 60), 'hour');
  if (minutes < 7 * 24 * 60) return say(Math.floor(minutes / 1440), 'day');
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
