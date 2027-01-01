/**
 * @file Overview.tsx
 * @description The first tab of a subject: a little of everything, each part leading to its tab.
 */
import React from 'react';
import { Mail } from 'lucide-react';
import type { MySubject, StudyNote } from '../../../types';
import type { TimetableEntry } from '../../../services/timetable.service';
import { clock } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { Columns, Head, MeterRow, Ring } from '../../show';
import { Avatar, Button, Panel } from '../../ui';
import { HomeworkChain, NoteTiles, averageMark, sortHomework, type HomeworkItem } from '../homework';
import { dayName, type NextLesson, type SubjectTests } from './subject';
import { MarksChart, Upcoming } from './Tests';
import type { SubjectTab } from './tabs';

interface OverviewProps {
  subject: MySubject;
  homework: HomeworkItem[];
  notes: StudyNote[];
  tests: SubjectTests;
  lessons: TimetableEntry[];
  next: NextLesson | null;
  onTab: (tab: SubjectTab) => void;
  onHomework: (id: string) => void;
  onNote: (note: StudyNote) => void;
}

const More: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <Button variant="quiet" size="sm" onClick={onClick} className="-my-1 text-link">
    {children}
  </Button>
);

export const Teacher: React.FC<{ subject: MySubject }> = ({ subject: { teacher, name } }) => (
  <Panel>
    <Head title="Teacher" />
    {teacher ? (
      <>
        <div className="flex items-center gap-3">
          <Avatar name={teacher.name} size={48} />
          <span className="min-w-0">
            <b className="block text-heading">{teacher.name}</b>
            <span className="text-xs text-muted">{teacher.designation ?? `${name} teacher`}</span>
          </span>
        </div>
        <a
          href={`mailto:${teacher.email}?subject=${encodeURIComponent(`${name} question`)}`}
          className="mt-3.5 flex h-10 items-center justify-center gap-2 rounded-lg bg-second px-4 text-sm font-bold text-on-second hover:brightness-95"
        >
          <Mail className="size-4" aria-hidden /> Send an email
        </a>
      </>
    ) : (
      <p className="text-sm text-muted">The school has not chosen a teacher for this subject yet.</p>
    )}
  </Panel>
);

export const SoFar: React.FC<{ homework: HomeworkItem[]; subject: string }> = ({ homework, subject }) => {
  const { tone } = subjectLook(subject);
  const sent = homework.filter((h) => h.submittedAt).length;
  const average = averageMark(homework);
  if (!homework.length) return null;
  return (
    <Panel className="grid justify-items-center gap-4">
      <Head title="My homework" className="mb-0 w-full" />
      {average !== null && <Ring value={average} size={128} tone={tone} label="average" />}
      <div className="w-full">
        <MeterRow label="Handed in" value={(sent / homework.length) * 100} tone={tone} end={`${sent} of ${homework.length}`} />
      </div>
    </Panel>
  );
};

export const Overview: React.FC<OverviewProps> = ({ subject, homework, notes, tests, lessons, next, onTab, onHomework, onNote }) => {
  const { tone } = subjectLook(subject.name);
  const { open, waiting, marked } = sortHomework(homework);
  const shown = [...open, ...waiting, ...marked].slice(0, 4);
  return (
    <Columns
      side={
        <>
          <Teacher subject={subject} />
          <SoFar homework={homework} subject={subject.name} />
          {lessons.length > 0 && (
            <Panel>
              <Head title="Each week" action={<More onClick={() => onTab('lessons')}>See all</More>} className="mb-2" />
              <ol aria-label={`${subject.name} lessons each week`} className="grid grid-cols-3 gap-1.5">
                {lessons.map((e) => {
                  const isNext = e.id === next?.entry.id;
                  return (
                    <li key={e.id} data-tone={tone} className={cn('rounded-xl px-2.5 py-2 text-xs', isNext ? 'bg-tone text-on-tone' : 'bg-tone-soft text-tone-ink')}>
                      {dayName(e.dayOfWeek).slice(0, 3)}
                      <b className="block text-base">{clock(e.startTime)}</b>
                      <span className="block leading-tight">{isNext ? 'Next' : e.roomNumber}</span>
                    </li>
                  );
                })}
              </ol>
            </Panel>
          )}
        </>
      }
    >
      <Panel>
        <Head title="Homework" action={<More onClick={() => onTab('homework')}>See all {homework.length || ''}</More>} />
        {shown.length ? (
          <HomeworkChain label={`${subject.name} homework`} items={shown} subject={false} canHandIn onOpen={onHomework} />
        ) : (
          <p className="text-sm text-muted">No homework has been set for {subject.name} yet.</p>
        )}
      </Panel>
      <section>
        <Head title="Newest notes" action={notes.length > 0 && <More onClick={() => onTab('notes')}>See all {notes.length}</More>} className="mb-2.5" />
        {notes.length ? (
          <NoteTiles notes={notes.slice(0, 3)} onOpen={onNote} className="sm:grid-cols-2 lg:grid-cols-3" />
        ) : (
          <Panel>
            <p className="text-sm text-muted">{subject.teacher?.name ?? 'The teacher'} has not shared any notes yet.</p>
          </Panel>
        )}
      </section>
      <Panel>
        <Head title="Tests" action={<More onClick={() => onTab('tests')}>See all</More>} />
        {tests.upcoming.length > 0 && (
          <div className="mb-4">
            <Upcoming tests={{ ...tests, upcoming: tests.upcoming.slice(0, 2) }} subject={subject.name} />
          </div>
        )}
        {tests.results.length > 0 ? (
          <MarksChart tests={tests} subject={subject.name} />
        ) : (
          <p className="text-sm text-muted">Marks appear here when the school publishes results.</p>
        )}
      </Panel>
    </Columns>
  );
};
