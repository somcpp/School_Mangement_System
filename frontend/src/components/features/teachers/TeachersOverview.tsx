/**
 * @file TeachersOverview.tsx
 * @description Who teaches how much, and how many teachers each subject has. Counted from the timetable.
 */
import React from 'react';
import { BookOpen, Clock, GraduationCap, UserRoundX } from 'lucide-react';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import type { Teacher } from '../../../types';
import { Bars, Head, IconDot, Stat, Stats } from '../../show';
import { Panel } from '../../ui';

const subjectsOf = (teachers: Teacher[]) => {
  const all = new Map<string, Set<string>>();
  for (const t of teachers) for (const { subject } of t.assigned) all.set(subject, (all.get(subject) ?? new Set()).add(t.id));
  return [...all].map(([name, ids]) => ({ name, teachers: ids.size })).sort((a, b) => a.name.localeCompare(b.name));
};

/** First names, with a letter added when two people share one. */
const shortNames = (teachers: Teacher[]) => {
  const first = teachers.map((t) => t.name.split(' ')[0]);
  return teachers.map((t, i) => (first.filter((f) => f === first[i]).length > 1 ? `${first[i]} ${t.name.split(' ').pop()?.[0]}` : first[i]));
};

interface OverviewProps {
  teachers: Teacher[];
  subject: string;
  onSubject: (subject: string) => void;
}

export const TeachersOverview: React.FC<OverviewProps> = ({ teachers, subject, onSubject }) => {
  const active = teachers.filter((t) => t.status === 'ACTIVE');
  const lessons = active.reduce((sum, t) => sum + t.lessonsAWeek, 0);
  const free = active.filter((t) => t.lessonsAWeek === 0).length;
  const subjects = subjectsOf(active);
  const names = shortNames(active);
  const most = Math.max(...active.map((t) => t.lessonsAWeek), 1);

  return (
    <>
      <Stats>
        <Stat main label="Teachers" value={active.length} icon={GraduationCap} />
        <Stat label="Lessons a week" value={lessons} icon={Clock} tone="second" to="/timetable" />
        <Stat label="Each teacher takes" value={active.length ? Math.round(lessons / active.length) : 0} note="a week, on average" icon={BookOpen} tone="second" />
        <Stat label="Without lessons" value={free} icon={UserRoundX} tone={free ? 'risk' : 'ok'} />
      </Stats>
      <Panel className="min-w-0">
        <Head title="Lessons a week" note="From this year’s timetable" />
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Lessons a week, chart">
          <div style={{ minWidth: active.length * 54 }}>
            <Bars
              label="Lessons a week for each teacher"
              data={active.map((t, i) => ({ x: names[i], lessons: t.lessonsAWeek }))}
              series={[{ key: 'lessons', name: 'Lessons', tone: 'deep' }]}
              domain={[0, Math.ceil(most / 6) * 6]}
              height={220}
            />
          </div>
        </div>
      </Panel>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-label="Filter by subject">
        {subjects.map((s) => {
          const look = subjectLook(s.name);
          const on = s.name === subject;
          return (
            <li key={s.name}>
              <button
                type="button"
                aria-pressed={on}
                data-tone={on ? 'deep' : look.tone}
                onClick={() => onSubject(on ? '' : s.name)}
                className={cn(
                  'flex h-full w-full items-center gap-2.5 rounded-2xl p-3 text-left text-sm transition duration-200 hover:-translate-y-0.5',
                  on ? 'bg-deep text-on-deep' : 'bg-tone-soft text-tone-ink'
                )}
              >
                <IconDot icon={look.icon} tone={look.tone} size={34} square />
                <span className="min-w-0">
                  <b className="block leading-tight">{s.name}</b>
                  <span className="text-xs">{s.teachers === 1 ? '1 teacher' : `${s.teachers} teachers`}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
};
