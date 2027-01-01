/**
 * @file exam-view.ts
 * @description Turns an exam's real numbers into what the screens show: stages, grades and dates.
 */
import type { PathStep } from '../../show';
import type { ExamItem, ExamPaper, ExamSummary } from '../../../services';
import { todayInIndia } from '../../../lib/utils';

export type ExamTab = 'results' | 'marks' | 'dates';

const SCALE: [number, string][] = [[90, 'A+'], [80, 'A'], [70, 'B+'], [60, 'B'], [50, 'C'], [40, 'D']];
export const GRADES = [...SCALE.map(([, grade]) => grade), 'F'];
/** The same scale the server saves with, for a grade while typing. */
export const gradeFor = (percentage: number) => SCALE.find(([from]) => percentage >= from)?.[1] ?? 'F';

export const gradeTone = (grade: string | null) =>
  grade === 'F' ? 'risk' : grade?.startsWith('A') ? 'ok' : grade?.startsWith('B') ? 'second' : 'quiet';

/** The calendar day of an API date. */
export const dayOf = (date: string) => date.slice(0, 10);

const part = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString('en-IN', { ...options, timeZone: 'Asia/Kolkata' });
export const shortDate = (date: string) => part(date, { day: 'numeric', month: 'short' });
export const longDate = (date: string) => part(date, { weekday: 'long', day: 'numeric', month: 'long' });
export const weekday = (date: string) => part(date, { weekday: 'short' });
export const dateRange = (from: string, to: string) =>
  dayOf(from) === dayOf(to) ? shortDate(from) : `${shortDate(from)} to ${shortDate(to)}`;

/** "09:00 to 12:00" the way people say it. */
const clock = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h)) return time;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};
export const times = (p: { startTime: string; endTime: string }) => `${clock(p.startTime)} to ${clock(p.endTime)}`;

/** "room 12", or the name as it is when it already says what it is. */
export const roomText = (room?: string | null) => (room ? `, ${/^\d/.test(room) ? 'room ' : ''}${room}` : '');

export const daysUntil = (date: string, today = todayInIndia()) =>
  Math.round((Date.parse(dayOf(date)) - Date.parse(today)) / 86_400_000);
export const inDays = (date: string) => {
  const days = daysUntil(date);
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days > 1 ? `In ${days} days` : 'Done';
};

export const STATUS_WORDS: Record<ExamItem['status'], string> = {
  UPCOMING: 'Coming up',
  ONGOING: 'On now',
  COMPLETED: 'Marks being entered',
  PUBLISHED: 'Published',
};

/** What to open first: an exam on now, then one waiting for marks, then the next one. */
export const mostUseful = (exams: ExamItem[]) =>
  exams.find((e) => e.status === 'ONGOING') ??
  exams.find((e) => e.status === 'COMPLETED') ??
  [...exams].reverse().find((e) => e.status === 'UPCOMING') ??
  exams[0];

/** Marks open on the day of the paper. Once published, only the office can change them. */
export const canOpen = (p: ExamPaper, status: ExamItem['status'], isAdmin: boolean) =>
  p.canEnter && daysUntil(p.examDate) <= 0 && (isAdmin || status !== 'PUBLISHED');

export const marksProgress = (papers: ExamPaper[]) => {
  const marksIn = papers.reduce((sum, p) => sum + p.marksIn, 0);
  const expected = papers.reduce((sum, p) => sum + Math.max(p.students, p.marksIn), 0);
  const missing = papers.filter((p) => p.marksIn < p.students);
  return { marksIn, expected, missing, done: expected > 0 && missing.length === 0 };
};

/** Date sheet, exam days, marks, results: each one from what is really saved. */
export const stagesOf = ({ exam, papers }: ExamSummary, today = todayInIndia()): PathStep[] => {
  const { marksIn, expected, done } = marksProgress(papers);
  const over = dayOf(exam.endDate) < today;
  const published = exam.status === 'PUBLISHED';
  const finished = [papers.length > 0, over, over && done, published];
  const current = published ? -1 : finished.indexOf(false);
  const notes = [
    papers.length ? `${papers.length} papers` : 'No papers yet',
    dateRange(exam.startDate, exam.endDate),
    expected ? `${marksIn} of ${expected} in` : 'None yet',
    published ? 'Families can see them' : 'Not published',
  ];
  return ['Date sheet', 'Exam days', 'Marks', 'Results'].map((title, i) => ({
    id: title,
    title,
    note: notes[i],
    state: i === current ? 'now' : published || finished[i] ? 'past' : 'next',
  }));
};

export const firstTab = (summary: ExamSummary): ExamTab => {
  if (summary.exam.status === 'PUBLISHED') return 'results';
  if (dayOf(summary.exam.startDate) > todayInIndia()) return 'dates';
  return marksProgress(summary.papers).missing.some((p) => dayOf(p.examDate) <= todayInIndia()) ? 'marks' : 'results';
};

/** Average of each subject over the chosen papers, weighted by how many marks are in. */
export const bySubject = (papers: ExamPaper[]) => {
  const groups = new Map<string, { sum: number; marks: number; passed: number }>();
  for (const p of papers) {
    if (p.average === null) continue;
    const g = groups.get(p.subjectName) ?? { sum: 0, marks: 0, passed: 0 };
    groups.set(p.subjectName, { sum: g.sum + p.average * p.marksIn, marks: g.marks + p.marksIn, passed: g.passed + p.passed });
  }
  return [...groups]
    .map(([name, g]) => ({ name, average: Math.round((g.sum / g.marks) * 10) / 10, marks: g.marks, passed: g.passed }))
    .sort((a, b) => b.average - a.average);
};
