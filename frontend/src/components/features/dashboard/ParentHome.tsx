/**
 * @file ParentHome.tsx
 * @description The parent's home. It answers "Is my child in school, and what do I have to do?"
 */
import React from 'react';
import { BookOpen, CircleCheck, IndianRupee, Megaphone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useParentDashboard, useStudentAttendance, useTimetable } from '../../../hooks';
import type { ParentChild, TimetableEntry } from '../../../services';
import type { AttendanceStatus, StudentAttendanceSummary } from '../../../types';
import { NEEDED, STATUS, dayText } from '../../../lib/attendance';
import { daysUntil, fromToday, longDay, weekdayDate } from '../../../lib/dates';
import { rupees } from '../../../lib/money';
import { clock, flatWeek, positionIn, slotsOf } from '../../../lib/schoolDay';
import type { Tone } from '../../../lib/tones';
import { cn, todayInIndia } from '../../../lib/utils';
import { Columns, Head, Hero, HeroFact, IconDot, Row, Rows, useNow } from '../../show';
import { Button, ErrorNote, Loading, Panel } from '../../ui';
import { WithChild } from '../parents/WithChild';
import { dayName, nextSchoolDay } from '../timetable/days';
import { DayLessons, LatestMarks, More, WorkList, YearRing } from './FamilyPanels';
import { StaffSide } from './StaffSide';

/** GET /parent/dashboard */
export interface ParentDay {
  attendance: { todayStatus: AttendanceStatus | null; todayReason: string | null; presentDays: number; totalDays: number; percentage: number | null };
  fees: { outstandingDues: number; invoices: { id: string; balanceAmount: number | string; dueDate: string }[] };
  circulars: { id: string; title: string; priority: string; createdAt: string }[];
  assignments: { id: string; title: string; dueDate: string; subject: string; submissionStatus: string }[];
}

const IN_SCHOOL: AttendanceStatus[] = ['PRESENT', 'LATE', 'HALF_DAY'];

const Today: React.FC<{ child: ParentChild; day: ParentDay; entries: TimetableEntry[] }> = ({ child, day, entries }) => {
  const navigate = useNavigate();
  const now = useNow();
  const name = child.firstName;
  const { todayStatus: status, todayReason, percentage } = day.attendance;
  const slots = slotsOf(entries, now.day);
  const at = positionIn(slots, now.time);
  const next = nextSchoolDay(entries, now.day);
  const nextText = next ? `${next.name} starts at ${clock(next.slots[0].start)} with ${next.slots[0].title}.` : '';
  const lesson = at.current ? `Now in ${at.current.title}, until ${clock(at.current.end)}.` : '';
  const how = { LATE: 'Came in late.', HALF_DAY: 'Here for half the day.' }[status as string] ?? 'Marked present.';

  let title: string;
  let note: string;
  if (status && IN_SCHOOL.includes(status)) {
    title = at.phase === 'after' ? `${name} was in school today` : `${name} is in school`;
    note = at.phase === 'after' ? `${how} ${nextText}` : `${how} ${at.current?.kind === 'lesson' ? lesson : at.current ? `${at.current.title} until ${clock(at.current.end)}.` : ''}`;
  } else if (status === 'ABSENT') {
    title = `${name} is not in school today`;
    note = `Marked absent${todayReason ? `: ${todayReason}` : ', with no reason given'}. Call the school if this is a surprise.`;
  } else if (status === 'EXCUSED') {
    title = `${name} is on leave today`;
    note = todayReason ?? nextText;
  } else if (!slots.length) {
    title = 'No school today';
    note = nextText || 'The school has not added the timetable yet.';
  } else if (at.phase === 'before') {
    title = `School starts at ${clock(slots[0].start)}`;
    note = `The first lesson is ${slots[0].title}.`;
  } else {
    title = at.phase === 'after' ? 'School is over for today' : 'The register is not taken yet';
    note = at.phase === 'after' ? `No register was taken for ${name}'s class. ${nextText}` : `You will see here if ${name} is in school. ${lesson}`;
  }

  return (
    <Hero
      kicker={weekdayDate(new Date())}
      title={title}
      actions={
        <>
          <Button variant="accent" onClick={() => navigate('/timetable')}>{name}'s week</Button>
          <Button variant="deep" onClick={() => navigate('/attendance')}>Attendance</Button>
        </>
      }
      aside={
        percentage !== null && (
          <HeroFact label="Attendance this year" value={`${percentage}%`} note={percentage < NEEDED ? `Below the ${NEEDED}% needed` : percentage < NEEDED + 5 ? `Close to the ${NEEDED}% needed` : `Above the ${NEEDED}% needed`} />
        )
      }
    >
      {note}
    </Hero>
  );
};

const ToDo: React.FC<{ day: ParentDay; name: string }> = ({ day, name }) => {
  const navigate = useNavigate();
  const bill = day.fees.invoices[0];
  const late = day.assignments.filter((a) => a.submissionStatus === 'NOT_SUBMITTED' && daysUntil(a.dueDate) < 0);
  const notices = day.circulars.filter((c) => daysUntil(c.createdAt) > -14).sort((a, b) => Number(b.priority === 'URGENT' || b.priority === 'HIGH') - Number(a.priority === 'URGENT' || a.priority === 'HIGH'));
  const jobs: { id: string; icon: typeof BookOpen; tone: Tone; title: string; note: string; action: string; to: string }[] = [];
  if (bill) {
    const overdue = daysUntil(bill.dueDate) < 0;
    jobs.push({
      id: bill.id, icon: IndianRupee, tone: overdue ? 'risk' : 'deep', title: `${rupees(Number(bill.balanceAmount))} school fee`,
      note: overdue ? `Was due ${fromToday(bill.dueDate)}, ${longDay(bill.dueDate)}` : `Due ${fromToday(bill.dueDate)}, ${longDay(bill.dueDate)}`, action: 'Pay', to: '/finance',
    });
  }
  if (late.length) {
    jobs.push({ id: 'late', icon: BookOpen, tone: 'amber', title: `${late.length} homework not handed in`, note: late.map((a) => a.subject).join(', '), action: 'See', to: '/homework' });
  }
  jobs.push(...notices.slice(0, 3 - Math.min(jobs.length, 2)).map((n) => ({ id: n.id, icon: Megaphone, tone: 'sky' as const, title: n.title, note: `Notice, ${fromToday(n.createdAt)}`, action: 'Read', to: '/announcements' })));

  return (
    <Panel>
      <Head title="For you to do" />
      {jobs.length === 0 ? (
        <div className="flex items-center gap-3">
          <IconDot icon={CircleCheck} tone="ok" />
          <p>
            <b className="block text-heading">Nothing is waiting</b>
            <span className="text-xs text-muted">Fees are paid and {name}'s homework is handed in.</span>
          </p>
        </div>
      ) : (
        <Rows>
          {jobs.map((job, i) => (
            <Row key={job.id} lead={<IconDot icon={job.icon} tone={job.tone} />} title={job.title} note={job.note}
              end={<Button size="sm" variant={i ? 'second' : 'primary'} onClick={() => navigate(job.to)}>{job.action}</Button>} />
          ))}
        </Rows>
      )}
    </Panel>
  );
};

/** Monday to Saturday, each day in the colour of how it went. */
const ThisWeek: React.FC<{ records: StudentAttendanceSummary['records']; name: string }> = ({ records, name }) => {
  const today = todayInIndia();
  const monday = new Date(`${today}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(monday);
    date.setUTCDate(date.getUTCDate() + i);
    const key = date.toISOString().slice(0, 10);
    return { key, record: records.find((r) => r.date.slice(0, 10) === key) };
  });
  const missed = days.filter((d) => d.record && !IN_SCHOOL.includes(d.record.status));
  const seen = days.filter((d) => d.record).length;
  return (
    <Panel>
      <Head title="This week" action={<More to="/attendance">Year</More>} />
      <ol className="grid grid-cols-6 gap-1.5">
        {days.map(({ key, record }) => (
          <li
            key={key}
            data-tone={record ? STATUS[record.status].tone : undefined}
            className={cn(
              'rounded-xl py-3 text-center text-xs',
              record ? 'bg-tone text-on-tone' : 'bg-surface-raised text-muted',
              key === today && 'outline-2 outline-offset-2 outline-heading'
            )}
          >
            {dayText(key, { weekday: 'short' })}
            <b className="block text-lg">{Number(key.slice(8))}</b>
            {record ? (
              <>
                <span className="block truncate px-0.5 max-sm:sr-only">{STATUS[record.status].name}</span>
                <span aria-hidden className="sm:hidden">{STATUS[record.status].name[0]}</span>
              </>
            ) : (
              <span className="block truncate px-0.5 max-sm:sr-only">{key > today ? 'To come' : key === today ? 'Not yet' : 'No mark'}</span>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">
        {missed.length
          ? missed.map((d) => `${dayName(dayText(d.key, { weekday: 'long' }))}: ${d.record!.reason ?? 'no reason given'}`).join('. ')
          : seen ? `${name} has not missed a day this week.` : 'No register has been taken this week.'}
      </p>
    </Panel>
  );
};

const ChildHome: React.FC<{ child: ParentChild }> = ({ child }) => {
  const day = useParentDashboard<ParentDay>(child.id);
  const attendance = useStudentAttendance(child.id);
  const week = useTimetable({ classId: child.enrollment?.classId, sectionId: child.enrollment?.sectionId });
  const entries = flatWeek(week.data);

  if (day.isLoading || week.isLoading) return <Panel><Loading rows={9} label={`Loading ${child.firstName}'s day`} /></Panel>;
  if (day.error || !day.data) return <ErrorNote error={day.error} what={`${child.firstName}'s day`} onRetry={() => void day.refetch()} />;
  const year = day.data.attendance;

  return (
    <Columns side={<StaffSide />}>
      <Today child={child} day={day.data} entries={entries} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <ToDo day={day.data} name={child.firstName} />
        {attendance.error ? (
          <ErrorNote error={attendance.error} what="this week" onRetry={() => void attendance.refetch()} />
        ) : attendance.data ? (
          <ThisWeek records={attendance.data.records} name={child.firstName} />
        ) : (
          <Panel><Loading rows={3} /></Panel>
        )}
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <DayLessons entries={entries} loading={false} error={week.error} onRetry={() => void week.refetch()} />
        <WorkList
          empty="No homework is due."
          items={day.data.assignments
            .map((a) => ({ ...a, done: a.submissionStatus === 'NOT_SUBMITTED' ? undefined : a.submissionStatus === 'GRADED' ? 'Marked' : 'Handed in' }))
            .sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)))}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <YearRing rate={year.percentage} attended={year.presentDays} total={year.totalDays} name={child.firstName} />
        <LatestMarks studentId={child.id} name={child.firstName} />
      </div>
    </Columns>
  );
};

export const ParentHome: React.FC = () => <WithChild>{(child) => <ChildHome child={child} />}</WithChild>;
