import { describe, expect, it } from 'vitest';
import type { ExamItem } from '../../../services';
import type { Assignment } from '../../../types';
import { byDay, eventsOf, feeEvents, homeworkEvents, moveMonth, weeksOf } from './events';

const exam = { id: 'e1', name: 'Annual', startDate: '2027-02-26T00:00:00.000Z', endDate: '2027-03-01T00:00:00.000Z' } as ExamItem;

describe('calendar events', () => {
  it('puts an exam on each of its days but not on Sunday', () => {
    expect(Object.keys(byDay(eventsOf([exam])))).toEqual(['2027-02-26', '2027-02-27', '2027-03-01']);
  });
  it('shows one piece of homework set to two classes once, on the Indian day it is due', () => {
    const piece = (id: string, section: string) =>
      ({ id, title: 'Map work', subjectId: 's', subject: { name: 'Social Science' }, dueDate: '2027-01-07T18:29:00.000Z', class: { name: 'Class 9' }, section: { name: section } }) as Assignment;
    expect(homeworkEvents([piece('b', 'B'), piece('a', 'A')])).toEqual([
      expect.objectContaining({ from: '2027-01-07', title: 'Map work', note: 'Social Science, 9 A, 9 B' }),
    ]);
  });
  it('shows a fee billed to every class once, and skips one without a date', () => {
    const due = '2027-01-15T00:00:00.000Z';
    expect(feeEvents([{ id: '1', name: 'Quarter 4', dueDate: due }, { id: '2', name: 'Quarter 4', dueDate: due }, { id: '3', name: 'Trip', dueDate: null }])).toHaveLength(1);
  });
  it('fills whole weeks around a month', () => {
    const days = weeksOf('2027-01');
    expect(days).toHaveLength(42);
    expect([days[0], days[41]]).toEqual(['2026-12-27', '2027-02-06']);
    expect(weeksOf('2026-02')).toHaveLength(28);
  });
  it('moves across a year end', () => {
    expect([moveMonth('2026-12', 1), moveMonth('2027-01', -1)]).toEqual(['2027-01', '2026-12']);
  });
});
