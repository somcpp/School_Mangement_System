import { describe, expect, it } from 'vitest';
import type { ExamPaper, ExamSummary } from '../../../services';
import { toCsv } from '../../../lib/csv';
import { attendancePoints } from '../reports/report-view';
import { bySubject, gradeFor, stagesOf } from './exam-view';

const paper = (over: Partial<ExamPaper>) => ({ students: 10, marksIn: 10, average: 60, passed: 9, subjectName: 'Maths', ...over }) as ExamPaper;
const exam = (status: ExamSummary['exam']['status'], papers: ExamPaper[]): ExamSummary => ({
  exam: { id: 'e', name: 'Half-yearly', startDate: '2026-09-21T00:00:00.000Z', endDate: '2026-09-26T00:00:00.000Z', status },
  papers,
  classes: [],
});
const states = (summary: ExamSummary, today: string) => stagesOf(summary, today).map((s) => s.state).join(' ');

describe('stages of an exam', () => {
  it('follow what is really done', () => {
    expect(states(exam('UPCOMING', []), '2026-09-01')).toBe('now next next next');
    expect(states(exam('UPCOMING', [paper({ marksIn: 0 })]), '2026-09-01')).toBe('past now next next');
    expect(states(exam('COMPLETED', [paper({ marksIn: 4 })]), '2026-10-01')).toBe('past past now next');
    expect(states(exam('COMPLETED', [paper({})]), '2026-10-01')).toBe('past past past now');
    expect(states(exam('PUBLISHED', [paper({ marksIn: 4 })]), '2026-10-01')).toBe('past past past past');
  });
});

it('averages a subject by student, not by class', () => {
  expect(bySubject([paper({ average: 90, marksIn: 30 }), paper({ average: 50, marksIn: 10 }), paper({ average: null, marksIn: 0 })])).toEqual([
    { name: 'Maths', average: 80, marks: 40, passed: 18 },
  ]);
});

it('grades on the server scale', () => {
  expect([90, 89.9, 70, 40, 39.9].map(gradeFor)).toEqual(['A+', 'A', 'B+', 'D', 'F']);
});

it('groups a long run of school days into weeks', () => {
  const days = Array.from({ length: 20 }, (_, i) => ({ date: new Date(Date.UTC(2026, 8, 7 + i)).toISOString().slice(0, 10), rate: i < 7 ? 90 : 80, absent: 0 }));
  expect(attendancePoints(days)).toMatchObject({ weekly: true, points: [{ rate: 90 }, { rate: 80 }, { rate: 80 }] });
});

it('downloads names that start like a formula as plain text', () => {
  expect(toCsv([['=SUM(A1)', 'A "B"', -5, null]])).toBe(`"'=SUM(A1)","A ""B""","-5",""`);
});
