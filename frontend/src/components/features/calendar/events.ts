/**
 * @file events.ts
 * @description What goes on the calendar: days of an exam, the day a notice went out, homework and
 * fees on the day they are due. All of it comes from the school's own records.
 */
import { dayKey } from '../../../lib/dates';
import type { ExamItem } from '../../../services';
import type { Announcement, Assignment } from '../../../types';

export type EventKind = 'exam' | 'notice' | 'homework' | 'fee';

export interface SchoolEvent {
  id: string;
  kind: EventKind;
  /** First and last day, YYYY-MM-DD. */
  from: string;
  to: string;
  title: string;
  /** One line more: the class, the amount. */
  note?: string;
  notice?: Announcement;
  link?: string;
}

const DAY = 86_400_000;
const plain = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const eventsOf = (exams: ExamItem[] = [], notices: Announcement[] = []): SchoolEvent[] =>
  [
    ...exams.map((e) => ({ id: e.id, kind: 'exam' as const, from: e.startDate.slice(0, 10), to: e.endDate.slice(0, 10), title: e.name })),
    ...notices.map((n) => ({ id: n.id, kind: 'notice' as const, from: dayKey(n.createdAt), to: dayKey(n.createdAt), title: n.title, notice: n })),
  ].sort((a, b) => a.from.localeCompare(b.from));

const onDay = (date: string) => ({ from: date, to: date });
const short = (h: Assignment) => `${h.class?.name.replace('Class ', '') ?? ''} ${h.section?.name ?? ''}`.trim();

/** The same piece set to several classes for one day is one event that names them all. */
export const homeworkEvents = (homework: Assignment[] = []): SchoolEvent[] => {
  const days = new Map<string, Assignment[]>();
  for (const h of homework) {
    const key = `${dayKey(h.dueDate)} ${h.subjectId} ${h.title}`;
    days.set(key, [...(days.get(key) ?? []), h]);
  }
  return [...days.values()].map((same) => ({
    id: same[0].id,
    kind: 'homework',
    ...onDay(dayKey(same[0].dueDate)),
    title: same[0].title,
    note: `${same[0].subject?.name ?? 'Homework'}, ${same.map(short).sort().join(', ')}`,
    link: `/homework?open=${same[0].id}`,
  }));
};

/** Fees with the same name and day are one event. */
export const feeEvents = (fees: { id: string; name: string; dueDate: string | null }[] = []): SchoolEvent[] =>
  [...new Map(fees.filter((f) => f.dueDate).map((f) => [`${f.name} ${f.dueDate}`, f])).values()].map((f) => ({
    id: f.id,
    kind: 'fee',
    ...onDay(dayKey(f.dueDate!)),
    title: f.name,
    note: 'Last day to pay',
    link: '/finance',
  }));

/** Events by day. Exams skip Sundays. */
export const byDay = (events: SchoolEvent[]) => {
  const days: Record<string, SchoolEvent[]> = {};
  for (const event of events) {
    for (let ms = Date.parse(event.from); ms <= Date.parse(event.to); ms += DAY) {
      if (event.kind === 'exam' && event.from !== event.to && new Date(ms).getUTCDay() === 0) continue;
      (days[plain(ms)] ??= []).push(event);
    }
  }
  return days;
};

/** A month as whole weeks from Sunday, with the days either side that fill them. */
export const weeksOf = (month: string) => {
  const [year, number] = month.split('-').map(Number);
  const first = Date.UTC(year, number - 1, 1);
  const start = first - new Date(first).getUTCDay() * DAY;
  const last = Date.UTC(year, number, 0);
  const cells = Math.ceil(((last - start) / DAY + 1) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => plain(start + i * DAY));
};

export const moveMonth = (month: string, by: number) => {
  const [year, number] = month.split('-').map(Number);
  return plain(Date.UTC(year, number - 1 + by, 1)).slice(0, 7);
};
