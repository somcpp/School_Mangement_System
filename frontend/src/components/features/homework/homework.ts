/**
 * @file homework.ts
 * @description One piece of homework as a student or parent sees it, and the words for when it is due.
 */
import type { Assignment } from '../../../types';

export type HomeworkStatus = 'PENDING' | 'OVERDUE' | 'SUBMITTED' | 'GRADED';

export interface HomeworkItem {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  description: string;
  dueDate: Date;
  maxMarks: number;
  status: HomeworkStatus;
  teacherName?: string;
  attachmentUrl?: string | null;
  submittedAt?: Date;
  /** Handed in after the day it was due. */
  late?: boolean;
  submissionNote?: string | null;
  submissionUrl?: string | null;
  marksObtained?: number;
  feedback?: string | null;
}

export const toHomework = (a: Assignment, now: Date = new Date()): HomeworkItem => {
  const submission = a.submissions?.[0];
  const dueDate = new Date(a.dueDate);
  const waiting = dueDate.getTime() < now.getTime() ? 'OVERDUE' : 'PENDING';
  return {
    id: a.id,
    subjectId: a.subjectId,
    subjectName: a.subject?.name ?? 'Homework',
    title: a.title,
    description: a.description,
    dueDate,
    maxMarks: Number(a.maxMarks) || 0,
    status: !submission ? waiting : submission.status === 'GRADED' ? 'GRADED' : 'SUBMITTED',
    teacherName: a.teacher?.user?.name,
    attachmentUrl: a.attachmentUrl,
    submittedAt: submission && new Date(submission.submittedAt),
    late: submission && new Date(submission.submittedAt) > dueDate,
    submissionNote: submission?.content ?? null,
    submissionUrl: submission?.attachmentUrl ?? null,
    marksObtained: submission?.marksObtained == null ? undefined : Number(submission.marksObtained),
    feedback: submission?.feedback ?? null,
  };
};

export const isOpenHomework = (h: HomeworkItem) => h.status === 'PENDING' || h.status === 'OVERDUE';

/** The calendar day in India, as YYYY-MM-DD. */
export const dayOf = (date: Date | string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(date));

export const shortDate = (date: Date | string) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

const daysUntil = (date: Date, now: Date) => Math.round((Date.parse(dayOf(date)) - Date.parse(dayOf(now))) / 86_400_000);

/** "Due today", "Due tomorrow", "Due in 3 days" or "2 days late". */
export const dueLabel = ({ dueDate }: { dueDate: Date }, now: Date = new Date()): string => {
  const days = daysUntil(dueDate, now);
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`;
  if (days === 0) return 'Due today';
  return days === 1 ? 'Due tomorrow' : `Due in ${days} days`;
};

/** Late, or due by the end of tomorrow. */
export const isUrgent = (h: HomeworkItem, now: Date = new Date()) => isOpenHomework(h) && daysUntil(h.dueDate, now) < 2;

/** To do, nearest first. Waiting for marks and marked, latest first. */
export const sortHomework = (items: HomeworkItem[]) => {
  const latest = (a: HomeworkItem, b: HomeworkItem) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0);
  return {
    open: items.filter(isOpenHomework).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()),
    waiting: items.filter((h) => h.status === 'SUBMITTED').sort(latest),
    marked: items.filter((h) => h.status === 'GRADED').sort(latest),
  };
};

/** Average of the marked pieces as a percentage, or null when nothing is marked. */
export const averageMark = (items: HomeworkItem[]) => {
  const scored = items.filter((h) => h.marksObtained !== undefined && h.maxMarks > 0);
  if (!scored.length) return null;
  return Math.round(scored.reduce((sum, h) => sum + (h.marksObtained! / h.maxMarks) * 100, 0) / scored.length);
};
