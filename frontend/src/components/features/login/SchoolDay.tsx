/**
 * The side of the sign-in page: a school day as steps, lit up by the real time in India. It says
 * what SchoolHub is for at each hour, not what any one school is doing.
 */
import React from 'react';
import { BookOpen, CalendarCheck, ClipboardList, NotebookPen, Users, type LucideIcon } from 'lucide-react';
import { weekdayDate } from '../../../lib/dates';
import { clock } from '../../../lib/schoolDay';
import { cn } from '../../../lib/utils';
import { useNow } from '../../show';

const DAY: { at: string; title: string; note: string; icon: LucideIcon }[] = [
  { at: '08:00', title: 'Register', note: 'Each class is marked once', icon: CalendarCheck },
  { at: '09:00', title: 'Lessons', note: 'Notes and timetable in one place', icon: BookOpen },
  { at: '12:00', title: 'Homework', note: 'Set, handed in and marked', icon: NotebookPen },
  { at: '14:00', title: 'Marks', note: 'Entered once, on the report card', icon: ClipboardList },
  { at: '16:00', title: 'Home', note: 'Parents see how the day went', icon: Users },
];

export const SchoolDay: React.FC = () => {
  const { time } = useNow();
  const now = DAY.reduce((last, step, i) => (time >= step.at ? i : last), -1);
  return (
    <div className="max-w-md rounded-3xl bg-deep-raised/60 p-5">
      <p className="mb-4 flex items-baseline justify-between gap-3 text-sm">
        <b>{weekdayDate(new Date())}</b>
        <span className="text-deep-quiet">{time} in India</span>
      </p>
      <ol aria-label="A school day with SchoolHub">
        {DAY.map(({ at, title, note, icon: Icon }, i) => (
          <li key={at} className="relative grid grid-cols-[38px_36px_minmax(0,1fr)] items-center gap-3 py-1.5">
            <span className="text-right text-xs text-deep-quiet">{clock(at)}</span>
            <span className="relative grid place-items-center self-stretch">
              {i < DAY.length - 1 && <i aria-hidden className={cn('absolute top-1/2 -bottom-7 w-0.5', i < now ? 'bg-accent' : 'bg-deep-line')} />}
              <span
                aria-hidden
                className={cn(
                  'relative grid size-9 place-items-center rounded-full transition-colors',
                  i === now ? 'bg-accent text-on-accent ring-4 ring-deep-line' : i < now ? 'bg-on-deep text-deep' : 'bg-deep text-deep-quiet ring-1 ring-deep-line'
                )}
              >
                <Icon className="size-4" />
              </span>
            </span>
            <span className="pl-1">
              <b className="block text-sm">{title}</b>
              <span className="text-xs text-deep-quiet">{note}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
