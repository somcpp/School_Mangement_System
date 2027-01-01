/** Panels shared by the student's home and the parent's home. */
import React from 'react';
import { Link } from 'react-router-dom';
import { useStudentResults } from '../../../hooks';
import type { TimetableEntry } from '../../../services';
import { NEEDED, standing } from '../../../lib/attendance';
import { daysUntil } from '../../../lib/dates';
import { clock, slotsOf } from '../../../lib/schoolDay';
import { subjectLook, type Tone } from '../../../lib/tones';
import { Bars, DayRibbon, dayNote, Head, IconDot, Ring, Row, Rows, useNow } from '../../show';
import { ErrorNote, Loading, Panel, Pill } from '../../ui';
import { dueLabel } from '../homework/homework';
import { nextSchoolDay, teacherOf } from '../timetable/days';

export const More: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className="rounded-lg bg-second px-3 py-1.5 text-xs font-bold text-on-second transition hover:brightness-95">{children}</Link>
);

const WEEK = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

interface DayLessonsProps {
  entries: TimetableEntry[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  /** Used to mark a lesson whose homework is due that day. */
  homework: Work[];
  /** Students open a subject from its lesson. */
  openSubjects?: boolean;
}

/** Today's lessons as a ribbon. When there are none left to show, the next school day. */
export const DayLessons: React.FC<DayLessonsProps> = ({ entries, loading, error, onRetry, homework, openSubjects = false }) => {
  const { day, time } = useNow();
  const today = slotsOf(entries, day);
  const over = today.length > 0 && today[today.length - 1].end <= time;
  const next = nextSchoolDay(entries, day);
  const showNext = (today.length === 0 || over) && next !== null;
  const slots = showNext ? next.slots : today;
  const daysAhead = showNext ? (WEEK.indexOf(next.day) - WEEK.indexOf(day) + 7) % 7 || 7 : 0;
  const isDue = (subject: string) => homework.some((w) => !w.done && w.subject === subject && daysUntil(w.dueDate) === daysAhead);

  return (
    <Panel>
      <Head title={showNext ? next.name : 'Today'} note={showNext ? `Starts at ${clock(slots[0].start)}` : dayNote(slots, time)} action={<More to="/timetable">Week</More>} />
      {loading ? (
        <Loading rows={3} />
      ) : error ? (
        <ErrorNote error={error} what="lessons" onRetry={onRetry} />
      ) : slots.length === 0 ? (
        <p className="text-sm text-muted">Lessons appear here once the school adds the timetable.</p>
      ) : (
        <DayRibbon
          slots={slots}
          live={!showNext}
          label={showNext ? `Lessons, ${next.name}` : "Today's lessons"}
          look={(slot) => ({
            ...subjectLook(slot.title),
            title: slot.title.replace('Mathematics', 'Maths'),
            lines: [teacherOf(slot.entry), slot.entry?.roomNumber],
            to: openSubjects && slot.entry ? `/my-subjects/${slot.entry.subjectId}` : undefined,
            badge: isDue(slot.title) ? 'Work due' : undefined,
          })}
        />
      )}
    </Panel>
  );
};

export interface Work {
  id: string;
  title: string;
  subject: string;
  dueDate: string | Date;
  /** Nothing when it is still to do. */
  done?: string;
}

export const WorkList: React.FC<{ items: Work[]; loading?: boolean; error?: unknown; onRetry?: () => void; empty: string }> = ({ items, loading, error, onRetry, empty }) => (
  <Panel>
    <Head title="Homework" action={<More to="/homework">See all</More>} />
    {loading ? (
      <Loading rows={4} />
    ) : error ? (
      <ErrorNote error={error} what="homework" onRetry={onRetry} />
    ) : items.length === 0 ? (
      <p className="text-sm text-muted">{empty}</p>
    ) : (
      <Rows>
        {items.slice(0, 5).map((w) => {
          const look = subjectLook(w.subject);
          const due = dueLabel({ dueDate: new Date(w.dueDate) });
          const late = !w.done && due.endsWith('late');
          return (
            <Row
              key={w.id}
              lead={<IconDot icon={look.icon} tone={look.tone} square size={38} />}
              title={<Link to={`/homework?open=${w.id}`} className="hover:underline">{w.title}</Link>}
              note={w.subject}
              end={<Pill tone={w.done ? 'ok' : late ? 'risk' : /today|tomorrow/.test(due) ? 'accent' : 'quiet'}>{w.done ?? due}</Pill>}
            />
          );
        })}
      </Rows>
    )}
  </Panel>
);

export const YearRing: React.FC<{ rate: number | null; attended: number; total: number; name?: string }> = ({ rate, attended, total, name }) => (
  <Panel className="flex flex-col">
    <Head title={name ? 'Attendance' : 'My attendance'} action={<More to="/attendance">Open</More>} />
    {rate === null ? (
      <p className="text-sm text-muted">It appears here after the first register of the year.</p>
    ) : (
      <div className="grid flex-1 place-items-center content-center gap-3 text-center">
        <Ring value={rate} mark={NEEDED} size={150} label={`${attended} of ${total} days`}>{rate}%</Ring>
        <p className="max-w-64 text-xs text-muted">{standing(attended, total, name)}</p>
      </div>
    )}
  </Panel>
);

/** Short enough to sit under a bar. */
const shortSubject = (name: string) => name.replace(/^Mathematics$/, 'Maths').replace(/^Computer Science$/, 'Comp').replace(/^Social Science$/, 'Social').slice(0, 10);

/** The newest published exam, beside the one before it. */
export const LatestMarks: React.FC<{ studentId: string; name?: string }> = ({ studentId, name }) => {
  const query = useStudentResults(studentId);
  const cards = (query.data?.reportCards ?? []).slice(-2);
  const latest = cards[cards.length - 1];
  const series = cards.map((c, i) => ({ key: c.exam.id, name: c.exam.name, tone: (i === cards.length - 1 ? 'deep' : 'accent') as Tone }));
  return (
    <Panel>
      <Head title={name ? 'Latest marks' : 'My marks'} action={<More to="/exams">Results</More>} />
      {query.isLoading ? (
        <Loading rows={5} />
      ) : query.error ? (
        <ErrorNote error={query.error} what="marks" onRetry={() => void query.refetch()} />
      ) : !latest ? (
        <p className="text-sm text-muted">Marks appear here once the school publishes an exam.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">
            <b className="text-xl text-heading">{latest.summary.overallPercentage}%</b> in {latest.exam.name}, grade {latest.summary.overallGrade}
          </p>
          <Bars
            label="Marks by subject"
            unit="%"
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            height={170}
            series={series}
            data={latest.results.map((r) => ({
              x: shortSubject(r.subjectName),
              ...Object.fromEntries(cards.map((c) => [c.exam.id, c.results.find((o) => o.subjectName === r.subjectName)?.percentage ?? null])),
            }))}
          />
        </>
      )}
    </Panel>
  );
};
