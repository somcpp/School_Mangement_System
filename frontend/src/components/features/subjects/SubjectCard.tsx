/** One subject as a door to its page: its colour, the next lesson, what is due and the last test. */
import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, NotebookPen, StickyNote } from 'lucide-react';
import type { MySubject, StudyNote } from '../../../types';
import { clock } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { IconDot, Meter } from '../../show';
import { Pill } from '../../ui';
import { dueLabel, isUrgent, sortHomework, type HomeworkItem } from '../homework';
import type { NextLesson, SubjectTests } from './subject';

interface SubjectCardProps {
  subject: MySubject;
  homework: HomeworkItem[];
  notes: StudyNote[];
  next: NextLesson | null;
  tests: SubjectTests;
}

const Fact: React.FC<{ icon: typeof Clock; children: React.ReactNode; end?: React.ReactNode }> = ({ icon: Icon, children, end }) => (
  <span className="flex min-h-6 items-center gap-2 text-xs">
    <Icon className="size-4 shrink-0 text-muted" aria-hidden />
    <span className="min-w-0 flex-1 truncate">{children}</span>
    {end}
  </span>
);

export const SubjectCard: React.FC<SubjectCardProps> = ({ subject, homework, notes, next, tests }) => {
  const look = subjectLook(subject.name);
  const { open } = sortHomework(homework);
  const last = tests.results.at(-1);
  return (
    <Link
      to={`/my-subjects/${subject.id}`}
      data-tone={look.tone}
      className="flex flex-col overflow-hidden rounded-3xl bg-surface transition duration-200 hover:-translate-y-0.5"
    >
      <span className="flex items-center gap-3 bg-tone-soft px-4.5 py-4 text-tone-ink">
        <IconDot icon={look.icon} tone={look.tone} square size={44} />
        <span className="min-w-0">
          <b className="block truncate text-base">{subject.name}</b>
          <span className="block truncate text-xs">{subject.teacher?.name ?? 'No teacher yet'}</span>
        </span>
      </span>
      <span className="grid flex-1 content-start gap-1.5 px-4.5 pt-3.5 pb-4">
        <Fact icon={Clock}>{next ? `${next.on ? 'On now' : next.when}, ${clock(next.entry.startTime)}` : 'No lessons on the timetable'}</Fact>
        <Fact icon={NotebookPen} end={open[0] && isUrgent(open[0]) && <Pill tone={open[0].status === 'OVERDUE' ? 'risk' : 'accent'}>{dueLabel(open[0])}</Pill>}>
          {open.length ? `${open.length} to do` : 'No homework to do'}
        </Fact>
        <Fact icon={StickyNote}>{notes[0] ? notes[0].title : 'No notes yet'}</Fact>
        {last ? (
          <span className="mt-2 flex items-center gap-3 border-t border-border pt-3 text-xs">
            <span className="text-muted">{last.exam.name}</span>
            <Meter value={last.percentage} tone={look.tone} label={`${last.exam.name} marks`} />
            <b className="text-sm text-heading">{Math.round(last.percentage)}%</b>
          </span>
        ) : (
          <span className="mt-2 border-t border-border pt-3 text-xs text-muted">No test results yet</span>
        )}
      </span>
    </Link>
  );
};
