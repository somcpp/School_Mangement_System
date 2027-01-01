/**
 * @file TeacherHomework.tsx
 * @description Homework for a teacher: work to check first, then what is still coming in, what is
 * finished, and the notes they shared.
 */
import React, { useState } from 'react';
import { BookPlus, CircleCheck, NotebookPen, StickyNote } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAssignments, useNotes, useRemoveNote } from '../../../hooks';
import { errorMessage } from '../../../lib/api';
import { subjectLook } from '../../../lib/tones';
import type { Assignment, StudyNote } from '../../../types';
import { Columns, Dots, Head, Hero, HeroFact, IconDot, Meter, Month, Row, Rows } from '../../show';
import { Button, Empty, ErrorNote, Loading, PageHeader, Panel, Pill, Table, Tabs, toast } from '../../ui';
import { dayOf, dueLabel, shortDate } from './homework';
import { MarkingDrawer } from './MarkingDrawer';
import { NoteDrawer, NoteTiles } from './NoteViews';
import { SetHomeworkDialog } from './SetHomeworkDialog';
import { ShareNoteDialog } from './ShareNoteDialog';
import type { HomeworkParams } from './useHomeworkParams';

const placeOf = (h: Assignment) => `${h.class?.name ?? ''} ${h.section?.name ?? ''}`.trim();
const handedIn = (h: Assignment) => h._count?.submissions ?? 0;
const isDue = (h: Assignment) => new Date(h.dueDate).getTime() < Date.now();

const First: React.FC<{ toCheck: Assignment[]; coming: Assignment[]; params: HomeworkParams }> = ({ toCheck, coming, params }) => {
  const total = toCheck.reduce((sum, h) => sum + (h.toCheck ?? 0), 0);
  const [first] = toCheck;
  const next = coming[0];
  return (
    <Hero
      kicker={first ? `${total} ${total === 1 ? 'piece' : 'pieces'} waiting for marks` : 'Nothing is waiting for marks'}
      title={first ? first.title : next ? `${next.title} is next` : 'Set the first homework'}
      actions={
        <>
          {first ? (
            <Button variant="accent" onClick={() => params.open(first.id)}>
              <NotebookPen aria-hidden /> Start checking
            </Button>
          ) : (
            <Button variant="accent" onClick={params.startNew}>
              <BookPlus aria-hidden /> Set homework
            </Button>
          )}
        </>
      }
      aside={next && <HeroFact label="Next to come in" value={shortDate(next.dueDate)} note={`${placeOf(next)}, ${handedIn(next)} of ${next.classSize ?? 0} so far`} />}
    >
      {first
        ? `${placeOf(first)}, ${first.toCheck} to check`
        : next
          ? `${placeOf(next)}, ${dueLabel({ dueDate: new Date(next.dueDate) }).toLowerCase()}`
          : 'Your classes see it as soon as you save.'}
    </Hero>
  );
};

/** One square per student, so a teacher sees at a glance how a class is doing. */
const ComingIn: React.FC<{ homework: Assignment[]; onOpen: (id: string) => void }> = ({ homework, onOpen }) => (
  <section className="min-w-0">
    <Head title="Still coming in" note={`${homework.length} open`} className="mb-2.5" />
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {homework.map((h) => {
        const look = subjectLook(h.subject?.name);
        return (
          <li key={h.id}>
            <button type="button" onClick={() => onOpen(h.id)} className="grid h-full w-full content-start gap-3 rounded-3xl bg-surface p-4.5 text-left transition duration-200 hover:bg-second-soft">
              <span className="flex items-start gap-3">
                <IconDot icon={look.icon} tone={look.tone} square />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm text-heading">{h.title}</b>
                  <span className="text-xs text-muted">{placeOf(h)}</span>
                </span>
                <Pill tone="quiet">{dueLabel({ dueDate: new Date(h.dueDate) })}</Pill>
              </span>
              <Dots done={handedIn(h)} total={h.classSize ?? 0} tone={look.tone} label="Handed in" />
              <span className="text-xs text-muted">
                {handedIn(h)} of {h.classSize ?? 0} handed in{h.toCheck ? `, ${h.toCheck} ready to check` : ''}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  </section>
);

const MyNotes: React.FC<{ onAdd: () => void; teacherId?: string }> = ({ onAdd, teacherId }) => {
  const notes = useNotes();
  const mine = (notes.data ?? []).filter((n) => !teacherId || n.teacher.id === teacherId);
  const remove = useRemoveNote();
  const [open, setOpen] = useState<StudyNote | null>(null);
  const [sure, setSure] = useState(false);
  const close = () => {
    setOpen(null);
    setSure(false);
  };
  return (
    <Panel>
      <Head
        title="Notes shared"
        action={
          <Button size="sm" variant="second" onClick={onAdd}>
            <StickyNote aria-hidden /> Add
          </Button>
        }
      />
      {notes.isLoading && <Loading rows={3} />}
      {notes.isError && <ErrorNote error={notes.error} what="notes" onRetry={() => void notes.refetch()} />}
      {notes.data && mine.length === 0 && <p className="text-sm text-muted">Share a short note or a link, and the class can read it any time.</p>}
      {mine.length > 0 && <NoteTiles notes={mine.slice(0, 6)} by="class" preview={false} onOpen={setOpen} />}
      <NoteDrawer
        note={open}
        onClose={close}
        footer={
          <Button
            variant={sure ? 'danger' : 'plain'}
            busy={remove.isPending}
            onClick={() => {
              if (!sure || !open) return setSure(true);
              remove.mutate(open.id, {
                onSuccess: () => {
                  toast.ok('Note removed');
                  close();
                },
                onError: (error) => toast.error(errorMessage(error)),
              });
            }}
          >
            {sure ? 'Yes, remove it for everyone' : 'Remove note'}
          </Button>
        }
      />
    </Panel>
  );
};

export const TeacherHomework: React.FC<{ params: HomeworkParams }> = ({ params }) => {
  const teacherId = useAuth().user?.teacherProfile?.id;
  const query = useAssignments();
  const [place, setPlace] = useState('');

  const mine = (query.data ?? []).filter((h) => !teacherId || h.teacherId === teacherId);
  const places = [...new Set(mine.map(placeOf))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const shown = mine.filter((h) => !place || placeOf(h) === place);
  const byDue = (a: Assignment, b: Assignment) => Date.parse(a.dueDate) - Date.parse(b.dueDate);
  const coming = shown.filter((h) => !isDue(h)).sort(byDue);
  const toCheck = shown.filter((h) => h.toCheck && isDue(h)).sort(byDue);
  const finished = shown.filter((h) => isDue(h) && !h.toCheck);
  const marks = Object.fromEntries(
    shown.map((h) => [dayOf(h.dueDate), { dot: true, label: 'Homework due' }])
  );

  const body = () => {
    if (query.isLoading) return <Panel><Loading rows={7} /></Panel>;
    if (query.isError) return <ErrorNote error={query.error} what="homework" onRetry={() => void query.refetch()} />;
    return (
      <Columns
        wide
        side={
          <>
            <MyNotes onAdd={params.startNote} teacherId={teacherId} />
            <Panel>
              <Month marks={marks} />
              <p className="mt-3 text-xs text-muted">A dot is a day homework is due.</p>
            </Panel>
          </>
        }
      >
        <First toCheck={toCheck} coming={coming} params={params} />
        {toCheck.length > 0 && (
          <Panel>
            <Head title="To check" note={`${toCheck.length} ${toCheck.length === 1 ? 'set' : 'sets'} of work`} />
            <Rows>
              {toCheck.map((h, i) => {
                const look = subjectLook(h.subject?.name);
                return (
                  <Row
                    key={h.id}
                    lead={<IconDot icon={look.icon} tone={look.tone} square />}
                    title={h.title}
                    note={
                      <span className="flex items-center gap-2.5">
                        <span className="shrink-0">
                          {placeOf(h)}, {handedIn(h) - (h.toCheck ?? 0)} of {handedIn(h)} marked
                        </span>
                        <Meter value={((handedIn(h) - (h.toCheck ?? 0)) / handedIn(h)) * 100} tone={look.tone} label="Marked" className="max-w-32 max-sm:hidden" />
                      </span>
                    }
                    end={
                      <Button size="sm" variant={i ? 'second' : 'primary'} aria-label={`Check ${h.title}, ${placeOf(h)}`} onClick={() => params.open(h.id)}>
                        Check {h.toCheck}
                      </Button>
                    }
                  />
                );
              })}
            </Rows>
          </Panel>
        )}
        {coming.length > 0 && <ComingIn homework={coming} onOpen={params.open} />}
        {finished.length > 0 && (
          <Panel>
            <Head title="Finished" />
            <Table
              label="Finished homework"
              rows={finished}
              rowKey={(h) => h.id}
              onRowClick={(h) => params.open(h.id)}
              columns={[
                { key: 'title', header: 'Homework', cell: (h) => <b className="text-heading">{h.title}</b> },
                { key: 'place', header: 'Class', cell: placeOf },
                { key: 'due', header: 'Was due', wideOnly: true, cell: (h) => shortDate(h.dueDate) },
                { key: 'in', header: 'Handed in', right: true, cell: (h) => `${handedIn(h)} of ${h.classSize ?? 0}` },
              ]}
            />
          </Panel>
        )}
        {shown.length === 0 && (
          <Panel>
            <Empty title="No homework set yet" action={<Button onClick={params.startNew}>Set homework</Button>}>
              What you set, who handed it in and what needs marks will be here.
            </Empty>
          </Panel>
        )}
        {shown.length > 0 && toCheck.length === 0 && (
          <Panel className="flex items-center gap-3">
            <IconDot icon={CircleCheck} tone="ok" />
            <span>
              <b className="block text-heading">All marked</b>
              <span className="text-xs text-muted">Everything handed in on time has its marks.</span>
            </span>
          </Panel>
        )}
      </Columns>
    );
  };

  return (
    <>
      {places.length > 1 && (
        <Tabs label="Class" value={place} onChange={setPlace} className="mb-3 bg-surface" options={[{ value: '', label: 'All classes' }, ...places.map((p) => ({ value: p, label: p }))]} />
      )}
      <PageHeader
        actions={
          <>
            <Button variant="second" onClick={params.startNote}>
              <StickyNote aria-hidden /> Share a note
            </Button>
            <Button onClick={params.startNew}>
              <BookPlus aria-hidden /> Set homework
            </Button>
          </>
        }
      >
        Homework you set, and the notes you share.
      </PageHeader>
      {body()}
      <MarkingDrawer id={params.openId} onClose={params.close} />
      <SetHomeworkDialog open={params.isNew} onClose={params.close} />
      <ShareNoteDialog open={params.isNote} onClose={params.close} />
    </>
  );
};
