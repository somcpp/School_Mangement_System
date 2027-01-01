/**
 * @file report-view.ts
 * @description Small sums behind the reports.
 */
import type { AttendanceReportData } from '../../../services';
import { shortDate } from '../exams/exam-view';

/** CBSE asks for 75% attendance to sit the board exams. */
export const ATTENDANCE_MINIMUM = 75;

export const addDays = (day: string, count: number) =>
  new Date(Date.parse(day) + count * 86_400_000).toISOString().slice(0, 10);

/** Each day, or each week (starting Monday) once there are more days than a chart can show. */
export const attendancePoints = (days: AttendanceReportData['days']) => {
  if (days.length <= 16) return { weekly: false, points: days.map((d) => ({ x: shortDate(d.date), rate: d.rate })) };
  const weeks = new Map<string, number[]>();
  for (const d of days) {
    const monday = addDays(d.date, -((new Date(d.date).getUTCDay() + 6) % 7));
    weeks.set(monday, [...(weeks.get(monday) ?? []), d.rate]);
  }
  return {
    weekly: true,
    points: [...weeks].map(([monday, rates]) => ({
      x: shortDate(monday),
      rate: Math.round((rates.reduce((a, b) => a + b, 0) / rates.length) * 10) / 10,
    })),
  };
};
