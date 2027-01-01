/** The panels around a register: every class, the last few days, one class over a month, and who is below 75%. */
import React from 'react';
import { Link } from 'react-router-dom';
import { useClassDays } from '../../../hooks';
import type { AttendanceOverview, SectionDay } from '../../../types';
import { RATE_KEY, dayText, rateTone } from '../../../lib/attendance';
import { cn, todayInIndia } from '../../../lib/utils';
import { Bars, Head, Key, Month, Row, Rows } from '../../show';
import { Avatar, Button, ErrorNote, Loading, Panel } from '../../ui';

interface PickProps {
  sections: SectionDay[];
  selected?: string;
  onPick: (id: string) => void;
}

/** One coloured button for each class. A class with no register yet has an outline. */
export const ClassGrid: React.FC<PickProps> = ({ sections, selected, onPick }) => {
  const classes = [...new Map(sections.map((s) => [s.classId, s.className])).entries()];
  const columns = Math.max(...classes.map(([id]) => sections.filter((s) => s.classId === id).length));
  return (
    <Panel>
      <Head title="Every class" note="Choose one to open it" />
      <div className="grid gap-1.5">
        {classes.map(([id, name]) => (
          <div key={id} className="grid items-center gap-1.5" style={{ gridTemplateColumns: `62px repeat(${columns}, minmax(0, 1fr))` }}>
            <span className="truncate text-xs text-muted">{name}</span>
            {sections.filter((s) => s.classId === id).map((s) => (
              <button
                key={s.id}
                type="button"
                data-tone={s.rate === null ? undefined : rateTone(s.rate)}
                aria-pressed={s.id === selected}
                aria-label={`${s.className} ${s.name}, ${s.rate === null ? 'not taken' : `${Math.round(s.rate)}%`}`}
                onClick={() => onPick(s.id)}
                className={cn(
                  'flex h-10 items-center justify-between rounded-lg px-2.5 text-xs transition duration-200 hover:-translate-y-0.5',
                  s.rate === null ? 'bg-surface-raised text-muted ring-1 ring-risk/60 ring-inset' : 'bg-tone text-on-tone',
                  s.id === selected && 'outline-2 outline-offset-2 outline-heading'
                )}
              >
                <span>{s.name}</span>
                <b>{s.rate === null ? 'Not taken' : `${Math.round(s.rate)}%`}</b>
              </button>
            ))}
          </div>
        ))}
      </div>
      <Key items={RATE_KEY} className="mt-3.5" />
    </Panel>
  );
};

/** A teacher's own classes, and which still need a register. */
export const MyClasses: React.FC<PickProps> = ({ sections, selected, onPick }) => {
  const done = sections.filter((s) => s.taken).length;
  return (
    <Panel className="on-deep bg-deep text-on-deep">
      <h2 className="text-base font-bold">My classes</h2>
      <p className="mb-2 text-xs text-deep-quiet">{done === sections.length ? 'Every register is done' : `${done} of ${sections.length} registers done`}</p>
      <ul className="divide-y divide-deep-line">
        {sections.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-2.5 last:pb-0">
            <span className="min-w-0 flex-1">
              <b className="block text-sm">{s.className} {s.name}</b>
              <span className="text-xs text-deep-quiet">
                {s.taken ? `${Math.round(s.rate ?? 0)}% in school, ${s.absent} absent` : `${s.students} students, not taken`}
              </span>
            </span>
            {s.id === selected ? (
              <span className="text-xs font-semibold text-deep-quiet">Open now</span>
            ) : (
              <Button size="sm" variant={s.taken ? 'deep' : 'accent'} onClick={() => onPick(s.id)}>{s.taken ? 'Open' : 'Take'}</Button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
};

export const LastDays: React.FC<{ title: string; days: { date: string; rate: number | null }[]; current: string }> = ({ title, days, current }) => (
  <Panel>
    <Head title={title} note="Last 5 school days" />
    {days.length === 0 ? (
      <p className="text-sm text-muted">No registers have been taken yet.</p>
    ) : (
      <Bars
        label={`${title}, last school days`}
        data={days.map((d) => ({ x: dayText(d.date), rate: d.rate }))}
        series={[{ key: 'rate', name: 'In school', tone: 'deep' }]}
        highlight={dayText(current)}
        unit="%"
        domain={[0, 100]}
        ticks={[0, 25, 50, 75, 100]}
        height={212}
      />
    )}
  </Panel>
);

/** One class through the year. Choosing a day opens that day's register. */
export const ClassMonth: React.FC<{ section: SectionDay; date: string; onPick: (date: string) => void }> = ({ section, date, onPick }) => {
  const days = useClassDays(section.id);
  const today = todayInIndia();
  const marks = Object.fromEntries(
    (days.data ?? []).flatMap((d) => (d.rate === null ? [] : [[d.date, { tone: rateTone(d.rate), label: `${Math.round(d.rate)}% in school, ${d.absent} absent` }]]))
  );
  // Early in a month there is nothing to see yet, so the last month with registers is shown
  const wanted = date.slice(0, 7);
  const last = days.data?.[days.data.length - 1]?.date.slice(0, 7);
  const start = !last || last > wanted || days.data?.some((d) => d.date.startsWith(wanted)) ? wanted : last;
  return (
    <Panel aria-label={`${section.className} ${section.name}, day by day`}>
      {days.isLoading ? (
        <Loading rows={5} />
      ) : days.error ? (
        <ErrorNote error={days.error} what="earlier days" onRetry={() => void days.refetch()} />
      ) : (
        <>
          <Month key={start} marks={marks} start={start} selected={date} onPick={(d) => d <= today && onPick(d)} />
          <p className="mt-3 text-xs text-muted">{section.className} {section.name}. Choose a day to open its register.</p>
        </>
      )}
    </Panel>
  );
};

export const BelowLine: React.FC<{ low: AttendanceOverview['low']; needed: number }> = ({ low, needed }) => {
  const [all, setAll] = React.useState(false);
  return (
    <Panel>
      <Head title={`Below ${needed}%`} note={low.length ? `${low.length} this year` : 'This year'} />
      {low.length === 0 ? (
        <p className="text-sm text-muted">Everyone is at {needed}% or above.</p>
      ) : (
        <>
          <Rows>
            {low.slice(0, all ? undefined : 5).map((s) => (
              <Row
                key={s.id}
                lead={<Avatar name={s.name} size={34} />}
                title={<Link to={`/students?find=${encodeURIComponent(s.name)}`} className="hover:underline">{s.name}</Link>}
                note={s.className}
                end={<b className="text-risk">{s.rate}%</b>}
              />
            ))}
          </Rows>
          {low.length > 5 && (
            <Button size="sm" variant="plain" className="mt-3 w-full" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${low.length}`}</Button>
          )}
        </>
      )}
    </Panel>
  );
};
