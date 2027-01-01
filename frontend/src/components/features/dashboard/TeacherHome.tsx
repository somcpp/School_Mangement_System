/**
 * @file TeacherHome.tsx
 * @description The teacher's home. It answers "What is next, and what do I owe?": the lesson on
 * now, today's periods, then work to finish.
 */
import React from 'react';
import { BookOpenCheck, CalendarCheck, CircleCheck, FilePen, PencilLine } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTeacherHome, useTimetable } from '../../../hooks';
import type { TeacherHomeData } from '../../../services/dashboard.service';
import { bellsOf, clock, flatWeek, positionIn, slotsOf, type DaySlot } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { Bars, Columns, DayRibbon, dayNote, Head, Hero, HeroFact, IconDot, Row, Rows, useNow } from '../../show';
import { Button, ErrorNote, Loading, Panel } from '../../ui';
import { classTones } from '../timetable/WeekView';
import { StaffSide } from './StaffSide';

const ORDER = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const nice = (day: string) => day[0] + day.slice(1).toLowerCase();
const classOf = (slot?: DaySlot) => (slot?.entry ? `${slot.entry.class?.name ?? ''} ${slot.entry.section?.name ?? ''}`.trim() : '');

/** The first lesson on the next day that has any. */
const nextDay = (entries: ReturnType<typeof flatWeek>, today: string) => {
  for (let i = 1; i <= 7; i++) {
    const day = ORDER[(ORDER.indexOf(today) + i) % 7];
    const first = slotsOf(entries, day)[0];
    if (first) return { day: i === 1 ? 'Tomorrow' : nice(day), first };
  }
  return null;
};

const Now: React.FC<{ slots: DaySlot[]; entries: ReturnType<typeof flatWeek>; sections: TeacherHomeData['sections'] }> = ({ slots, entries, sections }) => {
  const navigate = useNavigate();
  const { time, day } = useNow();
  const at = positionIn(slots, time);
  const onNow = at.current?.kind === 'lesson' ? at.current : undefined;
  const lesson = onNow ?? at.next;
  const section = sections.find((s) => s.id === lesson?.entry?.sectionId);
  const after = onNow ? at.next : lesson && slots.find((s) => s.kind === 'lesson' && s.start > lesson.start);
  const later = nextDay(entries, day);

  if (!lesson) {
    return (
      <Hero
        kicker={slots.length ? 'Your lessons are over for today' : 'You have no lessons today'}
        title={later ? `${later.day} starts with ${classOf(later.first)}` : 'Your timetable is empty'}
        actions={
          <>
            <Button variant="accent" onClick={() => navigate('/homework')}>
              <BookOpenCheck aria-hidden /> Check homework
            </Button>
            <Button variant="deep" onClick={() => navigate('/timetable')}>My week</Button>
          </>
        }
        aside={later && <HeroFact label="First lesson" value={clock(later.first.start)} note={[later.first.title, later.first.entry?.roomNumber].filter(Boolean).join(', ')} />}
      >
        {later ? `${later.first.title}, ${later.first.entry?.roomNumber ?? 'room not set'}` : 'Ask the school office to add your lessons.'}
      </Hero>
    );
  }
  return (
    <Hero
      kicker={onNow ? `Now, until ${clock(onNow.end)}` : `Next, at ${clock(lesson.start)}`}
      title={`${classOf(lesson)}, ${lesson.title}`}
      progress={onNow ? at.progress : undefined}
      actions={
        <>
          <Button variant="accent" onClick={() => navigate(`/attendance?section=${lesson.entry?.sectionId}`)}>
            <CalendarCheck aria-hidden /> {section?.taken ? 'See attendance' : 'Take attendance'}
          </Button>
          <Button variant="deep" onClick={() => navigate('/homework?new=1')}>Set homework</Button>
        </>
      }
      aside={
        after ? (
          <>
            <p className="text-xs text-deep-quiet">Then, at {clock(after.start)}</p>
            <p className="my-0.5 text-lg font-bold">{classOf(after)}</p>
            <p className="text-xs text-deep-quiet">{[after.title, after.entry?.roomNumber].filter(Boolean).join(', ')}</p>
          </>
        ) : (
          <HeroFact label="After this" value="Done" note="Your last lesson today" />
        )
      }
    >
      {[lesson.entry?.roomNumber, section && `${section.students} students`].filter(Boolean).join(', ')}
    </Hero>
  );
};

const ToFinish: React.FC<{ data: TeacherHomeData; begun: boolean }> = ({ data, begun }) => {
  const navigate = useNavigate();
  const open = data.sections.filter((s) => !s.taken);
  const jobs = [
    ...data.marksToEnter.slice(0, 2).map((m) => ({
      id: m.id, icon: PencilLine, tone: 'violet' as const, title: `${m.exam} marks, ${m.className}`, note: `${m.subject}, ${m.entered} of ${m.total} entered`, action: 'Enter', to: `/exams?exam=${m.examId}&tab=marks`,
    })),
    ...(begun && open.length
      ? [{
          id: 'registers', icon: CalendarCheck, tone: 'accent' as const, title: `${open.length} ${open.length === 1 ? 'register' : 'registers'} not taken`,
          note: open.map((s) => `${s.className.replace('Class ', '')} ${s.name}`).join(', '), action: 'Take', to: `/attendance?section=${open[0].id}`,
        }]
      : []),
    ...data.toCheck.map((a) => ({ id: a.id, icon: FilePen, tone: 'amber' as const, title: a.title, note: `${a.count} to check, ${a.className}`, action: 'Check', to: `/homework?open=${a.id}` })),
  ];
  return (
    <Panel>
      <Head title="To finish" note={jobs.length ? `${jobs.length} waiting` : undefined} />
      {jobs.length === 0 ? (
        <div className="flex items-center gap-3">
          <IconDot icon={CircleCheck} tone="ok" />
          <p>
            <b className="block text-heading">Nothing is waiting</b>
            <span className="text-xs text-muted">Marks, homework and registers are all done.</span>
          </p>
        </div>
      ) : (
        <Rows>
          {jobs.slice(0, 5).map((job, i) => (
            <Row key={job.id} lead={<IconDot icon={job.icon} tone={job.tone} />} title={job.title} note={job.note}
              end={<Button size="sm" variant={i ? 'second' : 'primary'} onClick={() => navigate(job.to)}>{job.action}</Button>} />
          ))}
        </Rows>
      )}
    </Panel>
  );
};

const Results: React.FC<{ results: TeacherHomeData['results'] }> = ({ results }) => {
  const groups = [...new Map(results.flatMap((r) => r.averages).map((a) => [`${a.order} ${a.subject}`, a])).values()].sort((a, b) => a.order - b.order);
  const oneSubject = new Set(groups.map((g) => g.subject)).size === 1;
  return (
    <Panel>
      <Head title="How my classes did" note="Average %" />
      <Bars
        label="Average marks of my classes"
        unit="%" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} height={196}
        series={results.map((r, i) => ({ key: r.examId, name: r.name, tone: i === results.length - 1 ? 'deep' : 'accent' }))}
        data={groups.map((g) => ({
          x: oneSubject ? g.className : `${g.className.replace('Class ', '')} ${g.subject.slice(0, 7)}`,
          ...Object.fromEntries(results.map((r) => [r.examId, r.averages.find((a) => a.className === g.className && a.subject === g.subject)?.average ?? null])),
        }))}
      />
    </Panel>
  );
};

const MyClasses: React.FC<{ sections: TeacherHomeData['sections'] }> = ({ sections }) => (
  <section>
    <Head title="My classes" className="mb-2.5" />
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {sections.map((s, i) => (
        <li key={s.id}>
          <Link
            to={`/academics?section=${s.id}`}
            data-tone={(['deep', 'accent', 'second', 'amber'] as const)[i % 4]}
            className="block h-full rounded-2xl bg-tone p-4 text-on-tone transition duration-200 hover:-translate-y-0.5"
          >
            <span className="flex items-start justify-between gap-2">
              <b className="text-lg leading-tight">{s.className.replace('Class ', '')} {s.name}</b>
              <span className="text-xs">{s.students} students</span>
            </span>
            <span className="mt-1 block truncate text-xs">{s.subjects.join(', ') || 'No lessons set'}</span>
            <span className="mt-3 block text-xs font-semibold">{s.taken ? `${s.rate ?? 0}% in school today` : 'Register not taken'}</span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

export const TeacherHome: React.FC = () => {
  const { data, error, isLoading, refetch } = useTeacherHome();
  const week = useTimetable({ teacherId: data?.teacherId }, Boolean(data));
  const { day, time } = useNow();

  if (isLoading || (data && week.isLoading)) return <Panel><Loading rows={8} /></Panel>;
  if (!data) return <ErrorNote error={error} what="your day" onRetry={() => void refetch()} />;
  if (week.isError) return <ErrorNote error={week.error} what="your timetable" onRetry={() => void week.refetch()} />;

  const entries = flatWeek(week.data);
  const slots = slotsOf(entries, day, bellsOf(entries));
  const tones = classTones(entries);
  return (
    <Columns side={<StaffSide />}>
      <Now slots={slots} entries={entries} sections={data.sections} />
      {slots.length > 0 && (
        <Panel>
          <Head title="Today" note={dayNote(slots, time)} action={<Link to="/timetable" className="rounded-lg bg-second px-3 py-1.5 text-xs font-bold text-on-second transition hover:brightness-95">Week</Link>} />
          <DayRibbon
            slots={slots}
            label="Your lessons today"
            look={(s) => ({
              title: classOf(s),
              lines: [s.title, s.entry?.roomNumber],
              tone: tones.get(classOf(s)) ?? 'violet',
              icon: subjectLook(s.title).icon,
              to: `/attendance?section=${s.entry?.sectionId}`,
              badge: data.sections.some((x) => x.id === s.entry?.sectionId && !x.taken) && s.start <= time ? 'Register' : undefined,
            })}
          />
        </Panel>
      )}
      <div className={cn('grid gap-4', data.results.length > 0 && 'md:grid-cols-2')}>
        <ToFinish data={data} begun={slots.length > 0 && time >= slots[0].start} />
        {data.results.length > 0 && <Results results={data.results} />}
      </div>
      <MyClasses sections={data.sections} />
    </Columns>
  );
};
