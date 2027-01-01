/**
 * @file TeacherWeek.tsx
 * @description One teacher's week, with a colour for each section they take.
 */
import React from 'react';
import { bellsOf, clock, flatWeek } from '../../../lib/schoolDay';
import type { Tone } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { SCHOOL_DAYS, type WeeklyTimetable } from '../../../services';
import { useNow } from '../../show';

const dayName = (day: string) => day[0] + day.slice(1, 3).toLowerCase();

export const TeacherWeek: React.FC<{ week: WeeklyTimetable; toneOf: (sectionId: string) => Tone }> = ({ week, toneOf }) => {
  const now = useNow();
  const entries = flatWeek(week);
  const bells = bellsOf(entries);
  const days = SCHOOL_DAYS.filter((d) => d !== 'SATURDAY' || entries.some((e) => e.dayOfWeek === d));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-165 table-fixed border-separate border-spacing-1 text-xs">
        <caption className="sr-only">Lessons this week</caption>
        <thead>
          <tr>
            <th scope="col" className="w-12 text-left font-normal text-muted">
              Time
            </th>
            {days.map((d) => (
              <th key={d} scope="col" className={cn('rounded-lg py-1.5 font-semibold', d === now.day ? 'bg-deep text-on-deep' : 'text-muted')}>
                {dayName(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bells.map((bell) => (
            <tr key={bell.start}>
              <th scope="row" className="text-left font-normal text-muted">
                {clock(bell.start)}
              </th>
              {days.map((d) => {
                const entry = entries.find((e) => e.dayOfWeek === d && e.startTime === bell.start);
                if (!entry) return <td key={d} className="h-11 rounded-lg bg-surface-raised" aria-label="Free" />;
                const on = d === now.day && entry.startTime <= now.time && now.time < entry.endTime;
                return (
                  <td
                    key={d}
                    data-tone={toneOf(entry.sectionId)}
                    className={cn('h-11 rounded-lg px-2', on ? 'bg-tone text-on-tone' : 'bg-tone-soft text-tone-ink')}
                  >
                    <b className="block truncate">{`${entry.class?.name.replace(/^Class /, '')} ${entry.section?.name}`}</b>
                    <span className="block truncate">{on ? 'Now' : entry.roomNumber}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
