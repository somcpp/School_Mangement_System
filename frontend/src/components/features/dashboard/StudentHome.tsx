/**
 * @file StudentHome.tsx
 * @description The student's home. It answers "What is next, and what do I have to do?"
 */
import React from 'react';
import { BookOpenCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { AuthUser } from '../../../context/AuthContext';
import { useMyAssignments, useStudentAttendance, useStudentResults, useTimetable } from '../../../hooks';
import type { TimetableEntry } from '../../../services';
import { fromToday, longDay } from '../../../lib/dates';
import { clock, flatWeek, positionIn, slotsOf } from '../../../lib/schoolDay';
import { Columns, Hero, HeroFact, useNow } from '../../show';
import { Button, ErrorNote, Loading, Panel } from '../../ui';
import { isUrgent, sortHomework, toHomework } from '../homework/homework';
import { nextSchoolDay, teacherOf } from '../timetable/days';
import { DayLessons, LatestMarks, WorkList, YearRing } from './FamilyPanels';
import { StaffSide } from './StaffSide';

const where = (entry?: TimetableEntry) => [teacherOf(entry), entry?.roomNumber].filter(Boolean).join(', ');

const Next: React.FC<{ entries: TimetableEntry[]; open: number; urgent: number; studentId: string }> = ({ entries, open, urgent, studentId }) => {
  const navigate = useNavigate();
  const { day, time } = useNow();
  const paper = useStudentResults(studentId).data?.upcoming[0];
  const slots = slotsOf(entries, day);
  const at = positionIn(slots, time);
  const onNow = at.current?.kind === 'lesson' ? at.current : undefined;
  const lesson = onNow ?? at.next;
  const later = nextSchoolDay(entries, day);

  const text = lesson
    ? {
        kicker: onNow ? `Now, until ${clock(onNow.end)}` : at.current ? `${at.current.title} until ${clock(at.current.end)}, then` : `Your first lesson, at ${clock(lesson.start)}`,
        title: lesson.title,
        note: where(lesson.entry),
      }
    : {
        kicker: slots.length ? 'School is over for today' : 'No lessons today',
        title: later ? `${later.name} starts with ${later.slots[0].title}` : 'Your timetable is not ready yet',
        note: later ? `${clock(later.slots[0].start)}, ${where(later.slots[0].entry)}` : 'The school has not added your lessons.',
      };
  const homework = urgent ? `${urgent} due by tomorrow` : open ? `${open} to hand in` : 'Homework is done';

  return (
    <Hero
      kicker={text.kicker}
      title={text.title}
      progress={onNow ? at.progress : undefined}
      actions={
        <>
          <Button variant={open ? 'accent' : 'deep'} onClick={() => navigate('/homework')}><BookOpenCheck aria-hidden /> {homework}</Button>
          <Button variant="deep" onClick={() => navigate('/timetable')}>My week</Button>
        </>
      }
      aside={
        paper ? (
          <HeroFact label="Next exam" value={fromToday(paper.examDate)} note={`${paper.subject}, ${longDay(paper.examDate)}`} />
        ) : onNow && at.next ? (
          <HeroFact label={`Then, at ${clock(at.next.start)}`} value={at.next.title} note={where(at.next.entry)} />
        ) : undefined
      }
    >
      {text.note}
    </Hero>
  );
};

export const StudentHome: React.FC<{ user: AuthUser }> = ({ user }) => {
  const studentId = user.studentProfile?.id ?? '';
  const place = user.studentProfile?.enrollments?.[0];
  const week = useTimetable({ classId: place?.classId, sectionId: place?.sectionId });
  const assignments = useMyAssignments();
  const attendance = useStudentAttendance(studentId);
  const entries = flatWeek(week.data);

  const { open, waiting, marked } = sortHomework((assignments.data ?? []).map((a) => toHomework(a)));
  const work = [...open, ...waiting, ...marked].map((h) => ({
    id: h.id,
    title: h.title,
    subject: h.subjectName,
    dueDate: h.dueDate,
    done: h.status === 'GRADED' ? `${h.marksObtained ?? '-'} of ${h.maxMarks}` : h.status === 'SUBMITTED' ? 'Handed in' : undefined,
  }));

  return (
    <Columns side={<StaffSide />}>
      {week.isLoading ? (
        <Panel className="bg-deep"><Loading rows={3} label="Loading your day" /></Panel>
      ) : (
        <Next entries={entries} open={open.length} urgent={open.filter((h) => isUrgent(h)).length} studentId={studentId} />
      )}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <DayLessons entries={entries} loading={week.isLoading} error={week.error} onRetry={() => void week.refetch()} />
        <div className="grid grid-cols-1 gap-4">
          <WorkList items={work} loading={assignments.isLoading} error={assignments.error} onRetry={() => void assignments.refetch()} empty="No homework has been set yet." />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        {attendance.error ? (
          <ErrorNote error={attendance.error} what="attendance" onRetry={() => void attendance.refetch()} />
        ) : attendance.data ? (
          <YearRing rate={attendance.data.summary.percentage} attended={attendance.data.summary.presentDays} total={attendance.data.summary.totalDays} />
        ) : (
          <Panel><Loading rows={4} /></Panel>
        )}
        <LatestMarks studentId={studentId} />
      </div>
    </Columns>
  );
};
