/**
 * @file OneStudentAttendance.tsx
 * @description One student's year: how it stands against the 75% needed, the month in colours,
 * each month as a bar, and every day missed. Used by the student and by their parents.
 */
import React from 'react';
import { useStudentAttendance } from '../../../hooks';
import type { AttendanceStatus } from '../../../types';
import { NEEDED, STATUS, dayText, standing } from '../../../lib/attendance';
import { Bars, Chain, DateBlock, Head, Key, MeterRow, Month, Ring, Row, Rows } from '../../show';
import { Empty, ErrorNote, Loading, Panel, Pill } from '../../ui';

export const OneStudentAttendance: React.FC<{ studentId: string; /** The child's first name, for a parent. */ name?: string }> = ({ studentId, name }) => {
  const query = useStudentAttendance(studentId);
  const [all, setAll] = React.useState(false);

  if (!studentId) return <Panel><Empty title="Your student record is not ready">Ask the school office to finish your admission.</Empty></Panel>;
  if (query.isLoading) return <Panel><Loading rows={8} label="Loading attendance" /></Panel>;
  if (query.error || !query.data) return <ErrorNote error={query.error} what="attendance" onRetry={() => void query.refetch()} />;

  const { summary, records, months } = query.data;
  if (records.length === 0) {
    return <Panel><Empty title="No attendance yet">It appears here after the first register of the year is taken.</Empty></Panel>;
  }
  const day = (date: string) => date.slice(0, 10);
  const missed = records.filter((r) => r.status === 'ABSENT' || r.status === 'HALF_DAY' || r.status === 'EXCUSED');
  const late = records.filter((r) => r.status === 'LATE');
  const marks = Object.fromEntries(records.map((r) => [day(r.date), { tone: STATUS[r.status].tone, label: [STATUS[r.status].name, r.reason].filter(Boolean).join(', ') }]));
  const used = [...new Set(records.map((r) => r.status))];
  const monthName = (m: string, month: 'short' | 'long' = 'short') => dayText(`${m}-01`, { month });
  const best = months.reduce((a, b) => ((b.rate ?? 0) > (a.rate ?? 0) ? b : a));

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Panel className="on-deep flex flex-col bg-deep text-on-deep">
          <h2 className="text-base font-bold">This year</h2>
          <div className="my-4 grid flex-1 place-items-center">
            {summary.percentage === null ? (
              <p className="text-sm text-deep-quiet">No school days counted yet.</p>
            ) : (
              <Ring value={summary.percentage} mark={NEEDED} onDeep size={176} label={`${summary.presentDays} of ${summary.totalDays} days`}>{summary.percentage}%</Ring>
            )}
          </div>
          {summary.totalDays > 0 && <p className="text-center text-sm text-deep-quiet">{standing(summary.presentDays, summary.totalDays, name ?? 'You')}</p>}
        </Panel>
        <Panel>
          <Month marks={marks} start={day(records[0].date).slice(0, 7)} />
          <Key items={used.map((s) => STATUS[s])} className="mt-3.5" />
        </Panel>
        <Panel className="md:max-xl:col-span-2">
          <Head title="Month by month" note={months.length > 1 ? `Best in ${monthName(best.month, 'long')}` : undefined} />
          <Bars
            label="Attendance each month"
            data={months.map((m) => ({ x: monthName(m.month), rate: m.rate }))}
            series={[{ key: 'rate', name: 'In school', tone: 'deep' }]}
            highlight={monthName(months[months.length - 1].month)}
            unit="%"
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            height={238}
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel>
          <Head title="Days missed" note={missed.length ? `${missed.length} this year` : undefined} />
          {missed.length === 0 ? (
            <p className="text-sm text-muted">{name ?? 'You'} {name ? 'has' : 'have'} not missed a day this year.</p>
          ) : (
            <>
              <Rows>
                {missed.slice(0, all ? undefined : 6).map((r) => (
                  <Row
                    key={r.id}
                    lead={<DateBlock date={r.date} tone={STATUS[r.status].tone} />}
                    title={dayText(r.date, { weekday: 'long' })}
                    note={r.reason || 'No reason given'}
                    end={<Pill tone={r.status === 'ABSENT' ? 'risk' : 'quiet'}>{STATUS[r.status].name}</Pill>}
                  />
                ))}
              </Rows>
              {missed.length > 6 && (
                <button type="button" className="mt-3 text-sm font-semibold text-link hover:underline" onClick={() => setAll(!all)}>
                  {all ? 'Show fewer' : `Show all ${missed.length}`}
                </button>
              )}
            </>
          )}
        </Panel>
        <Panel>
          <Head title="How the year went" note={`${records.length} registers`} />
          <div className="grid grid-cols-1 gap-4">
            {(Object.keys(STATUS) as AttendanceStatus[]).map((status) => {
              const days = records.filter((r) => r.status === status).length;
              if (!days && status !== 'LATE' && status !== 'ABSENT') return null;
              return <MeterRow key={status} label={STATUS[status].name} value={(days / records.length) * 100} tone={status === 'PRESENT' ? undefined : STATUS[status].tone} end={`${days} ${days === 1 ? 'day' : 'days'}`} />;
            })}
          </div>
          {late.length > 0 && (
            <>
              <h3 className="mt-5 mb-1.5 text-sm font-bold">Came in late</h3>
              <Chain
                label="Days late"
                compact
                steps={late.slice(0, 4).map((r) => ({ id: r.id, when: dayText(r.date, { day: 'numeric', month: 'short' }), title: dayText(r.date, { weekday: 'long' }), note: r.reason ?? undefined, tone: 'amber' }))}
              />
            </>
          )}
          <p className="mt-4 text-xs text-muted">A late day counts as a day in school. Days on leave are not counted.</p>
        </Panel>
      </div>
    </div>
  );
};
