/** The school day in one line: what is over, what is on now, and what is next. */
import React, { useEffect, useState } from 'react';
import { clock, nowInIndia, positionIn, stateOf, type DaySlot } from '../../lib/schoolDay';
import { cn } from '../../lib/utils';
import { Head } from './Blocks';

/** The Indian time, kept fresh while the page is open. */
export const useNow = () => {
  const [now, setNow] = useState(() => nowInIndia());
  useEffect(() => {
    const timer = setInterval(() => setNow(nowInIndia()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

const phaseText = (slots: DaySlot[], time: string) => {
  const at = positionIn(slots, time);
  if (at.phase === 'before') return `Starts at ${clock(slots[0].start)}`;
  if (at.phase === 'after') return 'School is over for today';
  return at.current ? `${at.current.title}, ${at.minutesLeft} minutes left` : '';
};

interface DayStripProps {
  slots: DaySlot[];
  /** The second line of each block. The start time when left out. */
  note?: (slot: DaySlot) => string;
  title?: (slot: DaySlot) => string;
}

export const DayStrip: React.FC<DayStripProps> = ({ slots, note, title }) => {
  const { time } = useNow();
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  const { progress } = positionIn(slots, time);
  return (
    <section className="rounded-3xl bg-surface px-4.5 pt-4 pb-4.5">
      <Head title={today} note={slots.length ? phaseText(slots, time) : undefined} className="mb-3" />
      {slots.length === 0 ? (
        <p className="text-sm text-muted">No lessons today.</p>
      ) : (
        <ol className="flex gap-1 overflow-x-auto" aria-label="Today's periods">
          {slots.map((slot) => {
            const state = stateOf(slot, time);
            return (
              <li
                key={slot.id}
                aria-current={state === 'now' ? 'time' : undefined}
                className={cn(
                  'relative min-w-20 flex-1 overflow-hidden rounded-lg px-2.5 py-2 text-xs whitespace-nowrap',
                  slot.kind === 'break' && 'min-w-14 flex-[0.5]',
                  state === 'past' && 'bg-second-soft text-muted',
                  state === 'now' && 'bg-deep text-deep-quiet',
                  state === 'next' && 'bg-surface-raised text-muted'
                )}
              >
                <b className={cn('block truncate font-semibold', state === 'now' ? 'text-on-deep' : 'text-primary')}>{title?.(slot) ?? slot.title}</b>
                {note?.(slot) || clock(slot.start)}
                {state === 'now' && <i className="absolute bottom-0 left-0 h-1 bg-accent" style={{ width: `${progress}%` }} />}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
