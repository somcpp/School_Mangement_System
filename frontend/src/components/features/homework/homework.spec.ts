import { describe, expect, it } from 'vitest';
import type { Assignment, AssignmentSubmission } from '../../../types';
import { averageMark, dueLabel, isUrgent, sortHomework, toHomework } from './homework';

const NOW = new Date('2026-11-19T10:00:00+05:30');

const assignment = (over: Partial<Assignment> = {}): Assignment => ({
  id: 'a1', schoolId: 's', academicYearId: 'y', classId: 'c', sectionId: 'sec', subjectId: 'math', teacherId: 't',
  title: 'Exercise 4.3', description: 'Solve 1-8', dueDate: '2026-11-24T23:59:00+05:30',
  maxMarks: '20' as unknown as number, // the API sends decimals as text
  status: 'PUBLISHED', createdAt: '', updatedAt: '', ...over,
});
const handedIn = (over: Partial<AssignmentSubmission> = {}) => ({
  submissions: [{ id: 's1', assignmentId: 'a1', studentId: 'st', submittedAt: '2026-11-18', status: 'SUBMITTED', ...over }],
});
const piece = (over?: Partial<Assignment>) => toHomework(assignment(over), NOW);
const due = (day: string) => piece({ dueDate: `${day}T23:59:00+05:30` });

describe('toHomework', () => {
  it('knows what is to do, late, handed in and marked', () => {
    expect(piece()).toMatchObject({ status: 'PENDING', maxMarks: 20 });
    expect(due('2026-11-10').status).toBe('OVERDUE');
    expect(piece(handedIn())).toMatchObject({ status: 'SUBMITTED', marksObtained: undefined, late: false });
    expect(piece(handedIn({ submittedAt: '2026-11-26' })).late).toBe(true);
    expect(piece(handedIn({ status: 'GRADED', marksObtained: '18' as unknown as number, feedback: 'Great' }))).toMatchObject({
      status: 'GRADED', marksObtained: 18, feedback: 'Great',
    });
    expect(piece(handedIn({ status: 'GRADED', marksObtained: 0 })).marksObtained).toBe(0);
  });
});

describe('when it is due', () => {
  it('counts days on the Indian calendar', () => {
    const say = (day: string) => dueLabel(due(day), NOW);
    expect(['2026-11-19', '2026-11-20', '2026-11-24', '2026-11-18', '2026-11-17'].map(say)).toEqual([
      'Due today', 'Due tomorrow', 'Due in 5 days', '1 day late', '2 days late',
    ]);
  });

  it('asks for attention only for open work due by tomorrow', () => {
    expect(isUrgent(due('2026-11-20'), NOW)).toBe(true);
    expect(isUrgent(due('2026-11-24'), NOW)).toBe(false);
    expect(isUrgent(piece({ dueDate: '2026-11-18', ...handedIn() }), NOW)).toBe(false);
  });
});

describe('lists and averages', () => {
  it('puts the nearest first to do, and the latest first when done', () => {
    const { open, waiting, marked } = sortHomework([
      piece({ id: 'late', dueDate: '2026-11-30' }),
      piece({ id: 'soon', dueDate: '2026-11-21' }),
      piece({ id: 'old', ...handedIn({ submittedAt: '2026-11-01' }) }),
      piece({ id: 'new', ...handedIn({ submittedAt: '2026-11-15' }) }),
      piece({ id: 'done', ...handedIn({ status: 'GRADED', marksObtained: 10 }) }),
    ]);
    expect([open, waiting, marked].map((list) => list.map((h) => h.id))).toEqual([['soon', 'late'], ['new', 'old'], ['done']]);
  });

  it('averages marked work only', () => {
    expect(averageMark([piece()])).toBeNull();
    expect(averageMark([piece(handedIn({ status: 'GRADED', marksObtained: 10 })), piece(handedIn({ status: 'GRADED', marksObtained: 20 })), piece()])).toBe(75);
  });
});
