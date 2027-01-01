/**
 * @file AdminHome.tsx
 * @description The school admin's home. It answers "Is today under control?": what needs them,
 * then every class today, then how the year is going.
 */
import React from 'react';
import { CalendarCheck, CircleCheck, ClipboardCheck, GraduationCap, Megaphone, Wallet, UserRoundX, Users, UserRoundPlus, type LucideIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAdminHome } from '../../../hooks';
import type { AdminHomeData } from '../../../services/dashboard.service';
import type { Tone } from '../../../lib/tones';
import { Bars, Columns, Head, IconDot, Row, Rows, Stat, Stats, Trend, useNow } from '../../show';
import { Button, ErrorNote, Loading, Panel } from '../../ui';
import { SchoolMap } from './SchoolMap';
import { StaffSide } from './StaffSide';

interface Job {
  id: string;
  icon: LucideIcon;
  tone: Tone;
  title: string;
  note: string;
  action: string;
  to: string;
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const short = (s: { className: string; name: string }) => `${s.className.replace('Class ', '')} ${s.name}`;

/** Only real waiting work, most pressing first. Registers are asked for once the day has begun. */
const jobsOf = (data: AdminHomeData, time: string): Job[] => {
  const begun = data.lessons.length > 0 && time >= data.lessons[0].start;
  const open = data.sections.filter((s) => !s.taken && s.students > 0);
  const jobs: Job[] = [];
  if (begun && open.length) {
    jobs.push({
      id: 'registers', icon: CalendarCheck, tone: 'accent', title: `${count(open.length, 'register')} not taken`,
      note: `Class ${open.slice(0, 5).map(short).join(', ')}${open.length > 5 ? ' and more' : ''}`, action: 'Open', to: `/attendance?section=${open[0].id}`,
    });
  }
  if (data.waiting.lessonsWithoutTeacher) {
    jobs.push({
      id: 'lessons', icon: UserRoundX, tone: 'coral', title: `${count(data.waiting.lessonsWithoutTeacher, 'lesson')} today without a teacher`,
      note: 'They have a red edge in the day below', action: 'Timetable', to: '/timetable',
    });
  }
  for (const exam of data.waiting.resultsToPublish) {
    jobs.push({ id: exam.id, icon: ClipboardCheck, tone: 'violet', title: `${exam.name} results`, note: 'The exam is over and families are waiting', action: 'Review', to: `/exams?exam=${exam.id}&tab=results` });
  }
  if (data.waiting.subjectsWithoutTeacher) {
    jobs.push({
      id: 'subjects', icon: UserRoundPlus, tone: 'amber', title: `${count(data.waiting.subjectsWithoutTeacher, 'subject')} without a teacher`,
      note: 'Choose who teaches them', action: 'Classes', to: '/academics',
    });
  }
  return jobs;
};

const SHORTCUTS: { to: string; icon: LucideIcon; label: string; tone: Tone }[] = [
  { to: '/announcements?new=1', icon: Megaphone, label: 'Write a notice', tone: 'sky' },
  { to: '/students?new=1', icon: UserRoundPlus, label: 'Admit a student', tone: 'leaf' },
  { to: '/finance', icon: Wallet, label: 'Take a payment', tone: 'coral' },
];

const monthName = (month: string) => new Date(`${month}-01`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
const CLASS_TONES: Tone[] = ['deep', 'accent', 'violet'];

const Results: React.FC<{ results: NonNullable<AdminHomeData['results']> }> = ({ results }) => {
  const classes = [...new Map(results.averages.map((a) => [a.className, a.order])).entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).reverse();
  const subjects = [...new Set(results.averages.map((a) => a.subject))];
  return (
    <Panel>
      <Head title="Marks by subject" note={`${results.name}, average %`} />
      <Bars
        label={`${results.name}: average marks by subject`}
        unit="%"
        domain={[0, 100]}
        ticks={[0, 25, 50, 75, 100]}
        height={190}
        series={classes.map(([name], i) => ({ key: name, name, tone: CLASS_TONES[i] }))}
        data={subjects.map((subject) => ({
          x: subject.replace('Mathematics', 'Maths').replace('Computer Science', 'Computers').replace('Social Science', 'Social'),
          ...Object.fromEntries(
            classes.map(([name]) => [name, results.averages.find((a) => a.subject === subject && a.className === name)?.average ?? null])
          ),
        }))}
      />
    </Panel>
  );
};

export const AdminHome: React.FC = () => {
  const navigate = useNavigate();
  const { time } = useNow();
  const { data, error, isLoading, refetch } = useAdminHome();

  if (isLoading) return <Panel><Loading rows={8} /></Panel>;
  if (!data) return <ErrorNote error={error} what="today" onRetry={() => void refetch()} />;

  const jobs = jobsOf(data, time);
  const schoolDay = data.lessons.length > 0;
  const { attendance, counts } = data;

  return (
    <Columns side={<StaffSide />}>
      <Stats>
        <Stat
          main
          label={schoolDay ? 'In school' : 'Today'}
          value={attendance.rate !== null ? `${attendance.rate}%` : schoolDay ? 'No registers yet' : 'No lessons'}
          note={attendance.absent ? `${attendance.absent} absent` : undefined}
          icon={CalendarCheck}
          to="/attendance"
        />
        <Stat label="Registers" value={`${attendance.taken} of ${counts.sections}`} icon={CircleCheck} tone="second" to="/attendance" />
        <Stat label="Students" value={counts.students.toLocaleString('en-IN')} icon={Users} tone="deep" to="/students" />
        <Stat label="Teachers" value={counts.teachers.toLocaleString('en-IN')} icon={GraduationCap} tone="accent" to="/teachers" />
      </Stats>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel className="flex flex-col">
          <Head title="Needs you" note={jobs.length ? `${jobs.length} waiting` : undefined} />
          {jobs.length === 0 ? (
            <div className="flex items-center gap-3">
              <IconDot icon={CircleCheck} tone="ok" />
              <p>
                <b className="block text-heading">All clear</b>
                <span className="text-xs text-muted">Registers, results and teachers are all in place.</span>
              </p>
            </div>
          ) : (
            <Rows>
              {jobs.slice(0, 4).map((job, i) => (
                <Row
                  key={job.id}
                  lead={<IconDot icon={job.icon} tone={job.tone} />}
                  title={job.title}
                  note={job.note}
                  end={
                    <Button size="sm" variant={i ? 'second' : 'primary'} onClick={() => navigate(job.to)}>
                      {job.action}
                    </Button>
                  }
                />
              ))}
            </Rows>
          )}
          <nav aria-label="Often used" className="mt-auto grid grid-cols-3 gap-2 pt-4">
            {SHORTCUTS.map(({ to, icon: Icon, label, tone }) => (
              <Link key={to} to={to} data-tone={tone} className="flex flex-col gap-1.5 rounded-2xl bg-tone-soft p-3 text-xs font-bold text-tone-ink transition duration-200 hover:-translate-y-0.5">
                <Icon className="size-4.5" aria-hidden />
                {label}
              </Link>
            ))}
          </nav>
        </Panel>
        <Panel>
          <Head title="Attendance this year" />
          {attendance.months.length === 0 ? (
            <p className="text-sm text-muted">The first saved register starts this chart.</p>
          ) : (
            <Trend
              label="Attendance by month"
              unit="%"
              domain={[70, 100]}
              ticks={[70, 80, 90, 100]}
              height={176}
              series={[{ key: 'rate', name: 'In school', tone: 'accent' }]}
              mark={{ value: 75, name: 'Needed for board exams, 75%' }}
              data={attendance.months.map((m) => ({ x: monthName(m.month), rate: m.rate }))}
            />
          )}
        </Panel>
      </div>

      {schoolDay && <SchoolMap sections={data.sections} lessons={data.lessons} />}
      {data.results && data.results.averages.length > 0 && <Results results={data.results} />}
    </Columns>
  );
};
