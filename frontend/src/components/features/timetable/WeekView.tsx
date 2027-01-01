/**
 * @file WeekView.tsx
 * @description A week of lessons. A coloured grid on a computer; one day at a time on a phone.
 */
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { SCHOOL_DAYS, type DayOfWeek, type TimetableEntry } from '../../../services';
import { bellsOf, clock, slotsOf, stateOf } from '../../../lib/schoolDay';
import { HUES, subjectLook, type Tone } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { Chain, useNow } from '../../show';
import { Tabs } from '../../ui';
import { classOf, dayName, teacherOf, weekRows } from './days';

export interface NewSlot {
  day: DayOfWeek;
  number: number;
  start: string;
  end: string;
}

interface WeekViewProps {
  entries: TimetableEntry[];
  /** A class's week is coloured by subject, a teacher's week by class. */
  by: 'subject' | 'class';
  onPick: (entry: TimetableEntry) => void;
  /** Lets an admin fill an empty place. */
  onAdd?: (slot: NewSlot) => void;
}

/** A steady colour for each class in a teacher's week. */
export const classTones = (entries: TimetableEntry[]): Map<string, Tone> =>
  new Map([...new Set(entries.map(classOf))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((name, i) => [name, HUES[i % HUES.length]]));

export const WeekView: React.FC<WeekViewProps> = ({ entries, by, onPick, onAdd }) => {
  const { day: today, time } = useNow();
  const tones = classTones(entries);
  const toneOf = (e: TimetableEntry): Tone => (by === 'class' ? tones.get(classOf(e))! : subjectLook(e.subject?.name).tone);
  const title = (e: TimetableEntry) => (by === 'class' ? classOf(e) : (e.subject?.name ?? 'Lesson'));
  const note = (e: TimetableEntry) => (by === 'class' ? e.subject?.name : teacherOf(e));

  const days = SCHOOL_DAYS.filter((d) => d !== 'SATURDAY' || onAdd || entries.some((e) => e.dayOfWeek === d));
  const [picked, setPicked] = useState<DayOfWeek>(days.find((d) => d === today) ?? days[0]);
  const slots = slotsOf(entries, picked, by === 'class' ? bellsOf(entries) : []);
  const on = (e: TimetableEntry) => e.dayOfWeek === today && e.startTime <= time && time < e.endTime;

  return (
    <>
      <div className="md:hidden">
        <Tabs label="Day" value={picked} onChange={setPicked} options={days.map((d) => ({ value: d, label: d === today ? 'Today' : dayName(d).slice(0, 3) }))} className="mb-3 w-full" />
        {slots.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No lessons on {dayName(picked)}.</p>
        ) : (
          <Chain
            label={`Lessons on ${dayName(picked)}`}
            steps={slots.map((slot) => ({
              id: slot.id,
              when: clock(slot.start),
              title: slot.entry ? title(slot.entry) : slot.title,
              note: slot.entry && [note(slot.entry), slot.entry.roomNumber].filter(Boolean).join(', '),
              tone: slot.entry ? toneOf(slot.entry) : 'second',
              state: picked === today ? stateOf(slot, time) : 'next',
              end: slot.entry && (
                <button type="button" aria-label={`Open ${title(slot.entry)}`} className="rounded-lg px-2 py-1 text-xs font-semibold underline-offset-2 hover:underline" onClick={() => onPick(slot.entry!)}>
                  Open
                </button>
              ),
            }))}
          />
        )}
      </div>

      <div className="overflow-x-auto max-md:hidden">
        <table className="w-full min-w-170 table-fixed border-separate border-spacing-1">
          <caption className="sr-only">Lessons this week</caption>
          <thead>
            <tr>
              <th scope="col" className="w-15"><span className="sr-only">Time</span></th>
              {days.map((d) => (
                <th key={d} scope="col" className={cn('rounded-lg py-2 text-xs font-semibold', d === today ? 'bg-deep text-on-deep' : 'text-muted')}>
                  {dayName(d)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekRows(entries).map((row) =>
              row.kind === 'break' ? (
                <tr key={`break-${row.start}`}>
                  <th scope="row" className="text-left text-xs font-normal text-muted">{clock(row.start)}</th>
                  <td colSpan={days.length} className="rounded-lg bg-surface-raised py-1 text-center text-xs text-muted">{row.name}</td>
                </tr>
              ) : (
                <tr key={row.start}>
                  <th scope="row" className="text-left align-top text-xs font-normal text-muted">
                    <b className="mt-1.5 block text-sm text-heading">{clock(row.start)}</b>
                    {clock(row.end)}
                  </th>
                  {days.map((d) => {
                    const entry = entries.find((e) => e.dayOfWeek === d && e.startTime === row.start);
                    if (!entry) {
                      return (
                        <td key={d} className="h-15 p-0">
                          {onAdd ? (
                            <button
                              type="button"
                              aria-label={`Add a lesson on ${dayName(d)} at ${clock(row.start)}`}
                              onClick={() => onAdd({ day: d, number: row.number, start: row.start, end: row.end })}
                              className="grid size-full min-h-15 place-items-center rounded-lg bg-surface-raised text-muted transition-colors hover:bg-second-soft hover:text-heading"
                            >
                              <Plus className="size-4" aria-hidden />
                            </button>
                          ) : (
                            <span className="grid min-h-15 place-items-center rounded-lg bg-surface-raised text-xs text-muted">Free</span>
                          )}
                        </td>
                      );
                    }
                    const now = on(entry);
                    return (
                      <td key={d} className="h-15 p-0">
                        <button
                          type="button"
                          data-tone={toneOf(entry)}
                          aria-current={now ? 'time' : undefined}
                          onClick={() => onPick(entry)}
                          className={cn(
                            'relative block size-full min-h-15 overflow-hidden rounded-lg py-1.5 pr-2 pl-3 text-left text-xs transition duration-200 hover:brightness-95',
                            now ? 'bg-deep text-deep-quiet' : 'bg-tone-soft text-tone-ink'
                          )}
                        >
                          <i aria-hidden className={cn('absolute inset-y-0 left-0 w-1', now ? 'bg-accent' : 'bg-tone')} />
                          <b className={cn('block truncate text-sm', now && 'text-on-deep')}>{title(entry)}</b>
                          <span className="block truncate">{note(entry)}</span>
                          <span className="block truncate">{now ? `Now, until ${clock(entry.endTime)}` : entry.roomNumber}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </>
  );
};
