/**
 * @file CalendarPage.tsx
 * @description The school's month: exams, notices, homework and fees due, with the chosen day beside it. On a phone
 * the month is small and the days with something on are listed under it.
 */
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPanel } from '../components/features/calendar/DayPanel';
import { MonthGrid } from '../components/features/calendar/MonthGrid';
import { byDay, moveMonth, type EventKind, type SchoolEvent } from '../components/features/calendar/events';
import { Columns, DateBlock, Head, Month, Path, type DayMark } from '../components/show';
import { Button, ErrorNote, Loading, Panel } from '../components/ui';
import { useCalendar } from '../components/features/calendar/useCalendar';
import { dayMonth, daysUntil, fromToday, longDay } from '../lib/dates';
import { EVENT_LOOK } from '../lib/tones';
import { cn, todayInIndia } from '../lib/utils';


const EventRow: React.FC<{ event: SchoolEvent; onPick: (date: string) => void }> = ({ event, onPick }) => (
  <li>
    <button type="button" onClick={() => onPick(event.from)} className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-left transition-colors hover:bg-second-soft">
      <DateBlock date={event.from} tone={EVENT_LOOK[event.kind].tone} />
      <span className="min-w-0">
        <b className="block truncate text-sm text-heading">{event.title}</b>
        <span className="text-xs text-muted">
          {event.from === event.to ? fromToday(event.from) : daysUntil(event.from) > 0 ? `${fromToday(event.from)}, until ${longDay(event.to)}` : `until ${longDay(event.to)}`}
        </span>
      </span>
    </button>
  </li>
);

export const CalendarPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const asked = params.get('day') ?? '';
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : todayInIndia();
  const [month, setMonth] = useState(selected.slice(0, 7));
  const [hidden, setHidden] = useState<EventKind[]>([]);
  const { events: all, kinds, failed, loading, child } = useCalendar();

  const pick = (date: string) => {
    setParams({ day: date }, { replace: true });
    setMonth(date.slice(0, 7));
  };
  const inMonth = all.filter((e) => e.from.slice(0, 7) <= month && e.to.slice(0, 7) >= month);
  const shown = all.filter((e) => !hidden.includes(e.kind));
  const days = byDay(shown);
  const coming = shown.filter((e) => daysUntil(e.to) >= 0 && e.kind !== 'notice').slice(0, 6);
  const year = all.filter((e) => e.kind === 'exam').slice(-5);
  const nextExam = year.find((e) => daysUntil(e.to) >= 0);
  const thisMonth = shown.filter((e) => inMonth.includes(e));
  const title = new Date(`${month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const thisIsNow = month === todayInIndia().slice(0, 7);
  const marks: Record<string, DayMark> = {};
  for (const [date, events] of Object.entries(days)) {
    marks[date] = { tone: EVENT_LOOK[events[0].kind].tone, label: events.map((e) => e.title).join(', ') };
  }

  return (
    <>
      {failed && (
        <div className="mb-4">
          <ErrorNote error={failed.error} what="everything on the calendar" onRetry={failed.retry} />
        </div>
      )}
      {child}
      <Columns
        wide
        side={
          <>
            <DayPanel date={selected} events={days[selected] ?? []} />
            {thisIsNow && coming.length > 0 && (
              <Panel>
                <Head title="Coming up" />
                <ul className="grid grid-cols-1 gap-1.5">
                  {coming.map((e) => (
                    <EventRow key={e.id} event={e} onPick={pick} />
                  ))}
                </ul>
              </Panel>
            )}
            {!(thisIsNow && coming.length > 0) && <Panel>
              <Head title={`In ${title.split(' ')[0]}`} note={thisMonth.length ? `${thisMonth.length} in all` : undefined} />
              {thisMonth.length === 0 ? (
                <p className="text-sm text-muted">Nothing is planned this month.</p>
              ) : (
                <ul className="grid grid-cols-1 gap-1.5">
                  {thisMonth.slice(0, 6).map((e) => (
                    <EventRow key={e.id} event={e} onPick={pick} />
                  ))}
                </ul>
              )}
            </Panel>}
          </>
        }
      >
        <Panel>
          <div className="mb-3.5 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-lg font-bold max-md:hidden" aria-live="polite">
              {title}
            </h2>
            {kinds.map((kind) => {
              const { icon: Icon, name, tone } = EVENT_LOOK[kind];
              const on = !hidden.includes(kind);
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={on}
                  data-tone={tone}
                  onClick={() => setHidden((h) => (on ? [...h, kind] : h.filter((k) => k !== kind)))}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors',
                    on ? 'bg-tone-soft text-tone-ink' : 'bg-surface-raised text-muted line-through'
                  )}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {name} {inMonth.filter((e) => e.kind === kind).length}
                </button>
              );
            })}
            <span className="flex items-center gap-1 max-md:hidden">
              <Button size="sm" variant="second" onClick={() => pick(todayInIndia())}>
                Today
              </Button>
              <Button size="sm" variant="quiet" aria-label="Month before" onClick={() => setMonth(moveMonth(month, -1))}>
                <ChevronLeft aria-hidden />
              </Button>
              <Button size="sm" variant="quiet" aria-label="Month after" onClick={() => setMonth(moveMonth(month, 1))}>
                <ChevronRight aria-hidden />
              </Button>
            </span>
          </div>
          {loading ? (
            <Loading rows={9} />
          ) : (
            <>
              <div className="max-md:hidden">
                <MonthGrid month={month} days={days} selected={selected} onPick={pick} />
              </div>
              <div className="md:hidden">
                <Month marks={marks} start={selected.slice(0, 7)} selected={selected} onPick={pick} />
              </div>
            </>
          )}
        </Panel>
        {year.length > 1 && (
          <Panel className="max-md:hidden">
            <Head title="Exams through the year" note={`${year.filter((e) => daysUntil(e.to) < 0).length} of ${year.length} over`} />
            <Path
              label="Exams through the year"
              steps={year.map((e) => ({
                id: e.id,
                title: e.title,
                note: dayMonth(e.from),
                state: daysUntil(e.to) < 0 ? 'past' : e.id === nextExam?.id ? 'now' : 'next',
              }))}
            />
          </Panel>
        )}
      </Columns>
    </>
  );
};

export default CalendarPage;
