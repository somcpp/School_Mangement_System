import { describe, expect, it } from 'vitest';
import type { StudentResults } from '../../../services/exam.service';
import type { TimetableEntry } from '../../../services/timetable.service';
import { nextLesson, testsOf } from './subject';

const lesson = (dayOfWeek: string, startTime: string, endTime: string) =>
  ({ id: `${dayOfWeek}${startTime}`, dayOfWeek, startTime, endTime }) as TimetableEntry;
const week = [lesson('MONDAY', '11:00', '11:45'), lesson('MONDAY', '08:00', '08:45'), lesson('THURSDAY', '09:00', '09:45')];
const at = (day: string, time: string) => {
  const found = nextLesson(week, { day, time });
  return found && [found.when, found.entry.startTime, found.on];
};

describe('nextLesson', () => {
  it('finds the lesson on now, later today, or on a later day', () => {
    expect(at('MONDAY', '08:10')).toEqual(['Today', '08:00', true]);
    expect(at('MONDAY', '08:45')).toEqual(['Today', '11:00', false]);
    expect(at('MONDAY', '12:00')).toEqual(['Thursday', '09:00', false]);
    expect(at('SUNDAY', '12:00')).toEqual(['Tomorrow', '08:00', false]);
  });

  it('comes round to the same day next week, and copes with an empty timetable', () => {
    expect(nextLesson([week[2]], { day: 'THURSDAY', time: '10:00' })?.when).toBe('Next Thursday');
    expect(nextLesson([], { day: 'MONDAY', time: '08:00' })).toBeNull();
  });
});

describe('testsOf', () => {
  it('keeps one subject, oldest exam first', () => {
    const card = (id: string, startDate: string) => ({ exam: { id, name: id, startDate }, results: [{ subjectCode: 'M' }, { subjectCode: 'S' }] });
    const tests = {
      reportCards: [card('second', '2026-09-01'), card('first', '2026-07-01')],
      upcoming: [{ id: 'p1', subject: 'Maths' }, { id: 'p2', subject: 'Science' }],
    } as unknown as StudentResults;
    const { results, upcoming } = testsOf({ code: 'M', name: 'Maths' }, tests);
    expect(results.map((r) => r.exam.id)).toEqual(['first', 'second']);
    expect(upcoming.map((u) => u.id)).toEqual(['p1']);
    expect(testsOf({ code: 'M', name: 'Maths' }, undefined)).toEqual({ results: [], upcoming: [] });
  });
});
