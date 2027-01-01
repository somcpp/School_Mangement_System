/**
 * @file Month.tsx
 * @description A small month. Days can have a dot (something is on) or a full colour (present,
 * absent). Dates are plain YYYY-MM-DD text, so no time zone can move them.
 */
import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, todayInIndia } from '../../lib/utils';
import type { Tone } from '../../lib/tones';

export interface DayMark {
  /** Fills the day. */
  tone?: Tone;
  dot?: boolean;
  /** Read out with the date. */
  label?: string;
}

interface MonthProps {
  marks: Record<string, DayMark>;
  onDeep?: boolean;
  /** First month shown, YYYY-MM. This month when left out. */
  start?: string;
  selected?: string;
  onPick?: (date: string) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const Month: React.FC<MonthProps> = ({ marks, onDeep = false, start, selected, onPick }) => {
  const today = todayInIndia();
  const [month, setMonth] = useState(start ?? today.slice(0, 7));
  const [year, number] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, number - 1, 1));
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const title = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const move = (by: number) => {
    const next = new Date(Date.UTC(year, number - 1 + by, 1));
    setMonth(`${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}`);
  };
  const arrow = cn('grid size-7 place-items-center rounded-lg', onDeep ? 'hover:bg-deep-raised' : 'hover:bg-surface-raised');

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-base font-bold" aria-live="polite">
          {title}
        </h2>
        <span className="flex gap-0.5">
          <button type="button" aria-label="Month before" className={arrow} onClick={() => move(-1)}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button type="button" aria-label="Month after" className={arrow} onClick={() => move(1)}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </span>
      </div>
      <div className="grid grid-cols-7 gap-0.75 text-center text-xs">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} aria-hidden className={cn('grid h-7 place-items-center', onDeep ? 'text-deep-quiet' : 'text-muted')}>
            {d}
          </span>
        ))}
        {Array.from({ length: first.getUTCDay() }, (_, i) => (
          <span key={`gap-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = `${month}-${pad(i + 1)}`;
          const mark = marks[date];
          const isToday = date === today;
          const look = cn(
            'relative grid h-7.5 place-items-center rounded-lg font-semibold',
            mark?.tone && 'bg-tone text-on-tone',
            !mark?.tone && isToday && (onDeep ? 'bg-accent text-on-accent' : 'bg-deep text-on-deep'),
            mark?.tone && isToday && 'outline-2 outline-offset-1 outline-heading',
            date === selected && !isToday && (onDeep ? 'ring-1 ring-on-deep' : 'ring-1 ring-strong'),
            onPick && !mark?.tone && !isToday && (onDeep ? 'hover:bg-deep-raised' : 'hover:bg-surface-raised')
          );
          const inside = (
            <>
              {i + 1}
              {mark?.dot && <i className={cn('absolute bottom-0.75 size-1 rounded-full', isToday && onDeep ? 'bg-deep' : onDeep ? 'bg-accent' : 'bg-strong')} />}
            </>
          );
          const spoken = `${i + 1} ${title}${mark?.label ? `, ${mark.label}` : ''}`;
          return onPick ? (
            <button key={date} type="button" data-tone={mark?.tone} aria-label={spoken} aria-pressed={date === selected} className={look} onClick={() => onPick(date)}>
              {inside}
            </button>
          ) : (
            <span key={date} data-tone={mark?.tone} title={mark?.label} className={look}>
              {inside}
            </span>
          );
        })}
      </div>
    </div>
  );
};
