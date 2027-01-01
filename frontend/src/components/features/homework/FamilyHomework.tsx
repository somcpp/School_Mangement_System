/**
 * @file FamilyHomework.tsx
 * @description Homework for a student, and for a parent looking at one child: due soon first, then
 * what waits for marks, what was marked, and the newest notes.
 */
import React, { useState } from 'react';
import { CircleCheck, Hourglass } from 'lucide-react';
import { useAssignments, useNotes } from '../../../hooks';
import { subjectLook } from '../../../lib/tones';
import type { StudyNote } from '../../../types';
import { Columns, Head, Hero, HeroFact, IconDot, MeterRow, Month, Ring, Row, Rows } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel } from '../../ui';
import { averageMark, dayOf, dueLabel, shortDate, sortHomework, toHomework, type HomeworkItem } from './homework';
import { HomeworkChain } from './HomeworkChain';
import { HomeworkDrawer } from './HomeworkDrawer';
import { NoteDrawer, NoteTiles } from './NoteViews';
import type { HomeworkParams } from './useHomeworkParams';

interface FamilyHomeworkProps {
  params: HomeworkParams;
  /** The child a parent is looking at. A student leaves it out. */
  studentId?: string;
  childName?: string;
}

const First: React.FC<{ items: HomeworkItem[]; childName?: string; onOpen: (id: string) => void }> = ({ items, childName, onOpen }) => {
  const { open, waiting, marked } = sortHomework(items);
  const late = open.filter((h) => h.status === 'OVERDUE').length;
  // What can still be on time comes before what is already late.
  const next = open.find((h) => h.status === 'PENDING') ?? open[0];
  const average = averageMark(items);
  const aside = average === null
    ? <HeroFact label="Waiting for marks" value={waiting.length} note={waiting.length === 1 ? 'piece' : 'pieces'} />
    : <HeroFact label="Homework average" value={`${average}%`} note={`${marked.length} marked`} />;
  if (!next) {
    return (
      <Hero kicker="Nothing to do" title={childName ? `${childName} is up to date` : 'You are up to date'} aside={aside}>
        New homework appears here as soon as a teacher sets it.
      </Hero>
    );
  }
  return (
    <Hero
      kicker={`${next.subjectName}, ${dueLabel(next).toLowerCase()}`}
      title={next.title}
      actions={
        <Button variant="accent" onClick={() => onOpen(next.id)}>
          {childName ? 'See what to do' : 'Open and hand in'}
        </Button>
      }
      aside={aside}
    >
      {open.length === 1 ? 'The only piece to do' : `${open.length} pieces to do`}
      {late > 0 && `, ${late} of them late`}
    </Hero>
  );
};

const Marked: React.FC<{ items: HomeworkItem[]; onOpen: (id: string) => void }> = ({ items, onOpen }) => (
  <Panel>
    <Head title="Marked" note={`${items.length} ${items.length === 1 ? 'piece' : 'pieces'}`} />
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.slice(0, 6).map((h) => (
        <li key={h.id}>
          <button
            type="button"
            data-tone={subjectLook(h.subjectName).tone}
            onClick={() => onOpen(h.id)}
            className="flex h-full w-full items-center gap-3.5 rounded-2xl bg-tone-soft px-3.5 py-3 text-left text-tone-ink transition duration-200 hover:-translate-y-0.5"
          >
            <Ring value={h.maxMarks ? ((h.marksObtained ?? 0) / h.maxMarks) * 100 : 0} size={58} tone={subjectLook(h.subjectName).tone} label="Marks">
              {h.marksObtained}
            </Ring>
            <span className="min-w-0">
              <b className="block truncate text-sm">{h.title}</b>
              <span className="block text-xs">
                {h.subjectName}, out of {h.maxMarks}
              </span>
              {h.feedback && <span className="mt-0.5 line-clamp-2 block text-xs">{h.feedback}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  </Panel>
);

const BySubject: React.FC<{ items: HomeworkItem[] }> = ({ items }) => {
  const names = [...new Set(items.map((h) => h.subjectName))].sort();
  return (
    <Panel>
      <Head title="Handed in by subject" />
      <div className="grid gap-3">
        {names.map((name) => {
          const all = items.filter((h) => h.subjectName === name);
          const done = all.filter((h) => h.submittedAt).length;
          return <MeterRow key={name} label={name} value={(done / all.length) * 100} tone={subjectLook(name).tone} end={`${done} of ${all.length}`} />;
        })}
      </div>
    </Panel>
  );
};

export const FamilyHomework: React.FC<FamilyHomeworkProps> = ({ params, studentId, childName }) => {
  const filters = studentId ? { studentId } : undefined;
  const query = useAssignments(filters);
  const notes = useNotes(filters);
  const [note, setNote] = useState<StudyNote | null>(null);

  if (query.isLoading) return <Panel><Loading rows={8} /></Panel>;
  if (query.isError) return <ErrorNote error={query.error} what="homework" onRetry={() => void query.refetch()} />;

  const items = (query.data ?? []).map((a) => toHomework(a));
  const { open, waiting, marked } = sortHomework(items);
  const isStudent = !childName;
  const marks = Object.fromEntries(
    open.map((h) => [dayOf(h.dueDate), { tone: subjectLook(h.subjectName).tone, label: `${h.title} is due` }])
  );

  return (
    <>
      <Columns
        side={
          <>
            <Panel>
              <Month
                marks={marks}
                onPick={(date) => {
                  const due = open.find((h) => dayOf(h.dueDate) === date);
                  if (due) params.open(due.id);
                }}
              />
            </Panel>
            {items.length > 0 && <BySubject items={items} />}
            <Panel className="md:max-xl:col-span-2">
              <Head title="Newest notes" />
              {notes.isLoading && <Loading rows={3} />}
              {notes.isError && <ErrorNote error={notes.error} what="notes" onRetry={() => void notes.refetch()} />}
              {notes.data?.length === 0 && <p className="text-sm text-muted">Teachers have not shared any notes yet.</p>}
              {notes.data && <NoteTiles notes={notes.data.slice(0, 4)} by="subject" preview={false} onOpen={setNote} className="md:max-xl:grid-cols-2" />}
            </Panel>
          </>
        }
      >
        <First items={items} childName={childName} onOpen={params.open} />
        <Panel>
          <Head title="To do" note={open.length ? 'Nearest first' : undefined} />
          {open.length > 0 ? (
            <HomeworkChain label="Homework to do" items={open} canHandIn={isStudent} onOpen={params.open} />
          ) : items.length > 0 ? (
            <div className="flex items-center gap-3">
              <IconDot icon={CircleCheck} tone="ok" />
              <p className="text-sm">Everything is handed in.</p>
            </div>
          ) : (
            <Empty title="No homework yet">It appears here as soon as a teacher sets it.</Empty>
          )}
        </Panel>
        {waiting.length > 0 && (
          <Panel>
            <Head title="Handed in, waiting for marks" />
            <Rows>
              {waiting.slice(0, 6).map((h) => (
                <Row
                  key={h.id}
                  lead={<IconDot icon={Hourglass} tone={subjectLook(h.subjectName).tone} square size={36} />}
                  title={h.title}
                  note={`${h.subjectName}, handed in ${h.submittedAt ? shortDate(h.submittedAt) : ''}${h.late ? ', late' : ''}`}
                  end={
                    <Button size="sm" variant="plain" aria-label={`Open ${h.title}`} onClick={() => params.open(h.id)}>
                      Open
                    </Button>
                  }
                />
              ))}
            </Rows>
          </Panel>
        )}
        {marked.length > 0 && <Marked items={marked} onOpen={params.open} />}
      </Columns>
      <HomeworkDrawer item={items.find((h) => h.id === params.openId)} canHandIn={isStudent} onClose={params.close} />
      <NoteDrawer note={note} onClose={() => setNote(null)} />
    </>
  );
};
