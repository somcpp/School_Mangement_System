/**
 * @file SchoolMap.tsx
 * @description The whole school on one day: every class across, its lessons along the periods in
 * subject colours, the current period marked, and whether the register is in.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import type { AdminHomeData, HomeLesson } from '../../../services/dashboard.service';
import { clock } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { Head, useNow } from '../../show';
import { Panel } from '../../ui';

export const SchoolMap: React.FC<{ sections: AdminHomeData['sections']; lessons: HomeLesson[] }> = ({ sections, lessons }) => {
  const { time } = useNow();
  const periods = [...new Map(lessons.map((l) => [l.start, { start: l.start, end: l.end }])).values()].sort((a, b) =>
    a.start.localeCompare(b.start)
  );
  const isNow = (p: { start: string; end: string }) => p.start <= time && time < p.end;
  const running = periods.findIndex(isNow);
  const subjects = [...new Set(lessons.map((l) => l.subject))].sort();
  const at = new Map(lessons.map((l) => [`${l.sectionId} ${l.start}`, l]));
  const columns = { gridTemplateColumns: `44px repeat(${periods.length}, minmax(72px, 1fr)) 92px` };

  return (
    <Panel>
      <Head
        title="The school today"
        note={
          running >= 0
            ? `Period ${running + 1} is on, until ${clock(periods[running].end)}`
            : time < periods[0].start
              ? `Starts at ${clock(periods[0].start)}`
              : time >= periods[periods.length - 1].end
                ? 'Lessons are over'
                : 'Between lessons'
        }
      />
      <div className="overflow-x-auto pb-1">
        <div role="table" aria-label="Lessons and registers of every class today" className="grid min-w-155 gap-1 text-xs">
          <div role="row" className="grid items-end gap-1" style={columns}>
            <span role="columnheader" className="text-muted">
              Class
            </span>
            {periods.map((p, i) => (
              <span
                key={p.start}
                role="columnheader"
                className={cn('rounded-lg py-1.5 text-center', isNow(p) ? 'bg-deep text-on-deep' : 'bg-surface-raised text-muted')}
              >
                <b className="block">Period {i + 1}</b>
                {clock(p.start)}
              </span>
            ))}
            <span role="columnheader" className="sticky right-0 flex items-end justify-center self-stretch bg-surface pl-1 text-muted">
              In school
            </span>
          </div>
          {sections.map((s) => (
            <div key={s.id} role="row" className="grid items-center gap-1" style={columns}>
              <b role="rowheader" className="text-heading">
                {s.className.replace('Class ', '')} {s.name}
              </b>
              {periods.map((p) => {
                const lesson = at.get(`${s.id} ${p.start}`);
                const over = p.end <= time;
                return (
                  <span
                    key={p.start}
                    role="cell"
                    data-tone={lesson ? subjectLook(lesson.subject).tone : undefined}
                    title={lesson && `${lesson.subject}, ${lesson.teacher ?? 'no teacher'}${lesson.room ? `, ${lesson.room}` : ''}`}
                    className={cn(
                      'grid h-7.5 place-items-center truncate rounded-lg px-1',
                      !lesson && 'bg-surface-raised',
                      lesson && (isNow(p) ? 'bg-tone font-bold text-on-tone' : 'bg-tone-soft font-semibold text-tone-ink'),
                      over && 'opacity-45',
                      lesson && !lesson.teacher && 'ring-2 ring-risk ring-inset'
                    )}
                  >
                    {lesson ? lesson.subject.replace('Mathematics', 'Maths').replace(' Science', '') : ''}
                  </span>
                );
              })}
              <span role="cell" className="sticky right-0 bg-surface pl-1">
              <Link
                to={`/attendance?section=${s.id}`}
                aria-label={`Class ${s.className.replace('Class ', '')} ${s.name}: ${s.taken ? `${s.rate}% in school` : 'register not taken'}. Open`}
                className={cn(
                  'grid h-7.5 place-items-center rounded-lg font-bold transition hover:brightness-95',
                  !s.taken && 'text-risk ring-[1.5px] ring-risk ring-inset',
                  s.taken && (s.rate ?? 0) >= 95 && 'bg-deep text-on-deep',
                  s.taken && (s.rate ?? 0) < 95 && (s.rate ?? 0) >= 90 && 'bg-second text-on-second',
                  s.taken && (s.rate ?? 0) < 90 && 'bg-accent text-on-accent'
                )}
              >
                {s.taken ? (s.rate === null ? 'Saved' : `${s.rate}%`) : 'Not taken'}
              </Link>
              </span>
            </div>
          ))}
        </div>
      </div>
      <p aria-hidden className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {subjects.map((name) => (
          <span key={name} data-tone={subjectLook(name).tone} className="inline-flex items-center gap-1.5">
            <i className="size-2.25 rounded-[3px] bg-tone" />
            {name}
          </span>
        ))}
      </p>
    </Panel>
  );
};
