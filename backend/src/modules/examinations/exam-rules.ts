/**
 * @file exam-rules.ts
 * @description Small rules shared by exams and results: grades, percentages, and where an exam is.
 */
import { ExamStatus, UserRole } from '@prisma/client';
import { todayInIndia } from '../../utils/dates.js';
import type { Requester } from '../students/student-access.js';

const SCALE: [number, string][] = [[90, 'A+'], [80, 'A'], [70, 'B+'], [60, 'B'], [50, 'C'], [40, 'D']];

/** Grade letter for a percentage. */
export const gradeFor = (percentage: number) => SCALE.find(([from]) => percentage >= from)?.[1] ?? 'F';

/** Share of the maximum as a percentage with one decimal. */
export const percentage = (marks: number, max: number) => (max > 0 ? Math.round((marks / max) * 1000) / 10 : 0);

/** Published is decided by the school. Everything before that follows from the dates. */
export const statusOf = (
  exam: { status: ExamStatus; startDate: Date; endDate: Date },
  today = todayInIndia(),
): ExamStatus => {
  if (exam.status === ExamStatus.PUBLISHED) return exam.status;
  if (today < exam.startDate) return ExamStatus.UPCOMING;
  return today <= exam.endDate ? ExamStatus.ONGOING : ExamStatus.COMPLETED;
};

/** Students and parents see results only after the school publishes them. */
export const seesOnlyPublished = (requester?: Requester) =>
  requester?.role === UserRole.STUDENT || requester?.role === UserRole.PARENT;
