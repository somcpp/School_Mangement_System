/** A large month. Each day shows what is on it, and choosing a day opens it beside the month. */
import React from 'react';
import { EVENT_LOOK } from '../../../lib/tones';
import { cn, todayInIndia } from '../../../lib/utils';
import { longDay } from '../../../lib/dates';
import { weeksOf, type SchoolEvent } from './events';

interface MonthGridProps {
  month: string;
  days: Record<string, SchoolEvent[]>;
  selected: string;
  onPick: (date: string) => void;
}

const isLong = (e: SchoolEvent) => e.from !== e.to;
/** Padding of two cells and the gap between them, which a bar has to cross. */
const BETWEEN = 18;

export const MonthGrid: React.FC<MonthGridProps> = ({ month, days, selected, onPick }) => {
  const today = todayInIndia();
  const cells = weeksOf(month);
  const has = (i: number, event: SchoolEvent) => days[cells[i]]?.some((e) => e.id === event.id) ?? false;
  /** How many cells a bar starting here covers in its week; 0 when it began on an earlier day. */
  const spanAt = (i: number, event: SchoolEvent) => {
    if (i % 7 > 0 && has(i - 1, event)) return 0;
    let span = 1;
    while ((i + span) % 7 > 0 && has(i + span, event)) span++;
    return span;
  };
  return (
    <div>
      <div aria-hidden className="grid grid-cols-7 gap-1.5 rounded-lg bg-deep py-2 text-center text-xs font-semibold text-on-deep">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {cells.map((date, i) => {
          // Long events first, so their bar keeps the same line all week
          const events = [...(days[date] ?? [])].sort((a, b) => Number(isLong(b)) - Number(isLong(a)));
          const other = !date.startsWith(month);
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === selected}
              aria-current={date === today ? 'date' : undefined}
              aria-label={`${longDay(date)}${events.length ? `, ${events.map((e) => e.title).join(', ')}` : ''}`}
              onClick={() => onPick(date)}
              className={cn(
                'flex h-23 min-w-0 flex-col gap-1 rounded-xl p-1.5 text-left transition-colors',
                other ? 'opacity-45 hover:bg-surface-raised' : 'bg-surface-raised hover:bg-second-soft',
                date === selected && 'ring-2 ring-strong'
              )}
            >
              <span className={cn('grid size-6 place-items-center rounded-full text-xs font-bold', date === today && 'bg-accent text-on-accent')}>
                {Number(date.slice(8))}
              </span>
              {events.slice(0, 2).map((e) => {
                const span = spanAt(i, e);
                if (span === 0) return <span key={e.id} className="h-5 shrink-0" />;
                return (
                  <span
                    key={e.id}
                    data-tone={EVENT_LOOK[e.kind].tone}
                    style={{ width: `calc(${span * 100}% + ${(span - 1) * BETWEEN}px)` }}
                    className="relative z-10 h-5 shrink-0 truncate rounded-md bg-tone px-1.5 py-0.5 text-xs font-semibold text-on-tone"
                  >
                    {e.title}
                  </span>
                );
              })}
              {events.length > 2 && <span className="px-1 text-xs text-muted">{events.length - 2} more</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};
