/** Loads one week and shows it with its summary. Used for a class and for a teacher. */
import React, { useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { useTimetable } from '../../../hooks';
import type { TimetableEntry } from '../../../services';
import { clock, flatWeek, positionIn, slotsOf } from '../../../lib/schoolDay';
import { Head, useNow } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel } from '../../ui';
import { AddLesson } from './AddLesson';
import { LessonDialog } from './LessonDialog';
import { nextSchoolDay, classOf } from './days';
import { WeekSummary } from './WeekSummary';
import { WeekView, type NewSlot } from './WeekView';

export type WeekOf = { kind: 'class'; classId: string; sectionId: string; name: string } | { kind: 'teacher'; teacherId: string; name: string };

/** One line that says where the day is now. */
const nowText = (entries: TimetableEntry[], day: string, time: string, teacher: boolean) => {
  const say = (e?: TimetableEntry) => (teacher ? classOf(e) : (e?.subject?.name ?? 'Lesson'));
  const at = positionIn(slotsOf(entries, day), time);
  if (at.current?.entry) return `Now: ${say(at.current.entry)}, until ${clock(at.current.end)}`;
  if (at.next) return `Next: ${say(at.next.entry)}, at ${clock(at.next.start)}`;
  const next = nextSchoolDay(entries, day);
  return next ? `Next: ${next.name}, ${clock(next.slots[0].start)}, ${say(next.slots[0].entry)}` : '';
};

export const Week: React.FC<{ of: WeekOf; canEdit?: boolean; picker?: React.ReactNode; own?: boolean }> = ({ of, canEdit = false, picker, own = false }) => {
  const teacher = of.kind === 'teacher';
  const query = useTimetable(teacher ? { teacherId: of.teacherId } : { classId: of.classId, sectionId: of.sectionId });
  const { day, time } = useNow();
  const [open, setOpen] = useState<TimetableEntry | null>(null);
  const [adding, setAdding] = useState<NewSlot | true | null>(null);
  const entries = flatWeek(query.data);
  const by = teacher ? 'class' : 'subject';
  const add = canEdit && of.kind === 'class';

  return (
    <div className="grid grid-cols-1 gap-4">
      <Panel>
        <Head
          title={of.name}
          note={entries.length > 0 ? nowText(entries, day, time, teacher) : undefined}
          action={
            <span className="ml-auto flex flex-wrap items-center gap-2 print:hidden">
              {picker}
              {entries.length > 0 && (
                <Button variant="second" size="sm" className="h-9 max-sm:hidden" onClick={() => window.print()}><Printer aria-hidden /> Print</Button>
              )}
              {add && <Button size="sm" className="h-9" onClick={() => setAdding(true)}><Plus aria-hidden /> Add lesson</Button>}
            </span>
          }
        />
        {query.isLoading ? (
          <Loading rows={8} label="Loading the week" />
        ) : query.error ? (
          <ErrorNote error={query.error} what="the timetable" onRetry={() => void query.refetch()} />
        ) : entries.length === 0 ? (
          <Empty title="No lessons yet">
            {add ? 'Add the first lesson. After that you can fill the week by choosing an empty place.' : own ? 'Your lessons appear here once the school adds them.' : 'Lessons appear here once the school adds them.'}
          </Empty>
        ) : (
          <WeekView entries={entries} by={by} onPick={setOpen} onAdd={add ? setAdding : undefined} />
        )}
      </Panel>
      {entries.length > 0 && <WeekSummary entries={entries} by={by} />}
      {open && <LessonDialog entry={open} canEdit={canEdit} onClose={() => setOpen(null)} />}
      {adding && of.kind === 'class' && <AddLesson place={of} slot={adding === true ? undefined : adding} onClose={() => setAdding(null)} />}
    </div>
  );
};
