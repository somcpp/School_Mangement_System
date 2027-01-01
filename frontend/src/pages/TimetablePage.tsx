/**
 * @file TimetablePage.tsx
 * @description The week. A student sees their class, a parent their child's, a teacher their own
 * lessons or any class, and an admin any class or teacher, with changes.
 */
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useClasses, useTeachers } from '../hooks';
import { Week, type WeekOf } from '../components/features/timetable/Week';
import { WithChild } from '../components/features/parents/WithChild';
import { Empty, ErrorNote, Loading, Panel, Tabs } from '../components/ui';

const NoClass: React.FC<{ who: string }> = ({ who }) => (
  <Panel>
    <Empty title="No class yet">The week appears here once the school puts {who} in a class.</Empty>
  </Panel>
);

const StaffWeek: React.FC<{ teacherId?: string; admin: boolean }> = ({ teacherId, admin }) => {
  const classes = useClasses();
  const teachers = useTeachers();
  const [view, setView] = useState<'class' | 'teacher'>(admin ? 'class' : 'teacher');
  const [classPick, setClassPick] = useState('');
  const [teacherPick, setTeacherPick] = useState('');

  const places = (classes.data ?? []).flatMap((c) => (c.sections ?? []).map((s) => ({ kind: 'class' as const, classId: c.id, sectionId: s.id, name: `${c.name} ${s.name}` })));
  const people = teachers.data ?? [];
  const byClass = view === 'class';
  const needed = byClass ? classes : admin ? teachers : null;

  if (needed?.isLoading) return <Panel><Loading rows={9} label="Loading the timetable" /></Panel>;
  if (needed?.error) return <ErrorNote error={needed.error} what="the timetable" onRetry={() => void needed.refetch()} />;

  const place = places.find((p) => p.sectionId === classPick) ?? places[0];
  const person = people.find((t) => t.id === teacherPick) ?? people[0];
  const of: WeekOf | undefined = byClass
    ? place
    : admin
      ? person && { kind: 'teacher', teacherId: person.id, name: person.name }
      : teacherId
        ? { kind: 'teacher', teacherId, name: 'My week' }
        : undefined;
  const options = byClass ? places.map((p) => ({ id: p.sectionId, name: p.name })) : admin ? people.map((t) => ({ id: t.id, name: t.name })) : [];

  const picker = (
    <>
      <Tabs
        label="Show"
        value={view}
        onChange={setView}
        options={admin ? [{ value: 'class', label: 'By class' }, { value: 'teacher', label: 'By teacher' }] : [{ value: 'teacher', label: 'My week' }, { value: 'class', label: 'A class' }]}
      />
      {options.length > 0 && (
        <select
          aria-label={byClass ? 'Class' : 'Teacher'}
          value={byClass ? place?.sectionId : person?.id}
          onChange={(e) => (byClass ? setClassPick : setTeacherPick)(e.target.value)}
          className="h-9 max-w-44 rounded-lg border border-border-dark bg-surface px-2.5 text-sm font-semibold"
        >
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
    </>
  );
  if (!of) {
    return (
      <Panel>
        <div className="flex flex-wrap justify-end gap-2">{picker}</div>
        <Empty title={byClass ? 'No classes yet' : 'No teachers yet'}>{admin ? 'Add classes and teachers first, then plan the week here.' : 'Ask the school office to finish your record.'}</Empty>
      </Panel>
    );
  }
  return <Week of={of} canEdit={admin} picker={picker} own={!admin && !byClass} />;
};

export const TimetablePage: React.FC = () => {
  const { user } = useAuth();

  if (user?.role === 'PARENT') {
    return (
      <WithChild>
        {({ enrollment, firstName }) =>
          enrollment ? (
            <Week of={{ kind: 'class', classId: enrollment.classId, sectionId: enrollment.sectionId, name: `${enrollment.class.name} ${enrollment.section.name}` }} />
          ) : (
            <NoClass who={firstName} />
          )
        }
      </WithChild>
    );
  }
  if (user?.role === 'STUDENT') {
    const mine = user.studentProfile?.enrollments?.[0];
    return mine ? <Week own of={{ kind: 'class', classId: mine.classId, sectionId: mine.sectionId, name: `${mine.class.name} ${mine.section.name}` }} /> : <NoClass who="you" />;
  }
  return <StaffWeek admin={user?.role !== 'TEACHER'} teacherId={user?.teacherProfile?.id} />;
};

export default TimetablePage;
