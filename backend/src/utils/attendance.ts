/**
 * @file attendance.ts
 * @description One way to work out attendance, used by every screen and report.
 * Late is in school. Half a day is half. Days with any other status are not school days.
 */
import { AttendanceStatus } from '@prisma/client';

const WORTH: Partial<Record<AttendanceStatus, number>> = {
  PRESENT: 1,
  LATE: 1,
  HALF_DAY: 0.5,
  ABSENT: 0,
};

/** Statuses that count as a school day. */
export const COUNTED = Object.keys(WORTH) as AttendanceStatus[];

export interface StatusCount {
  status: AttendanceStatus;
  count: number;
}

/** How many school days were recorded, and how many of them were spent in school. */
export const attendanceDays = (counts: StatusCount[]) => {
  let days = 0;
  let attended = 0;
  for (const { status, count } of counts) {
    const worth = WORTH[status];
    if (worth === undefined) continue;
    days += count;
    attended += worth * count;
  }
  return { days, attended };
};

/** Percentage with one decimal, or null when nothing was recorded. Never 100% for "no records". */
export const attendanceRate = (counts: StatusCount[]): number | null => {
  const { days, attended } = attendanceDays(counts);
  return days ? Math.round((attended / days) * 1000) / 10 : null;
};
