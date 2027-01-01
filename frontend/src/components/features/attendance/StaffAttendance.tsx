/**
 * @file StaffAttendance.tsx
 * @description Attendance for the school admin (every class) and a teacher (the classes they
 * take). The address holds the class and the day, so a link can open one register.
 */
import React, { useEffect, useRef, useState } from 'react';
import { CalendarCheck, Clock, UserCheck, UserX } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useAttendanceOverview, useClassDays } from '../../../hooks';
import type { AttendanceOverview, SectionDay } from '../../../types';
import { dayText } from '../../../lib/attendance';
import { todayInIndia } from '../../../lib/utils';
import { Columns, Stat, Stats } from '../../show';
import { Button, Dialog, Empty, ErrorNote, Loading, PageHeader, Panel } from '../../ui';
import { BelowLine, ClassGrid, ClassMonth, LastDays, MyClasses } from './ClassPanels';
import { Register } from './Register';

const field = 'h-9 rounded-lg border border-border-dark bg-surface px-2.5 text-sm font-semibold';

const SchoolStats: React.FC<{ total: AttendanceOverview['total']; today: boolean }> = ({ total, today }) => (
  <Stats>
    <Stat main icon={UserCheck} label={today ? 'In school today' : 'In school'} value={total.rate === null ? 'None yet' : `${total.rate}%`} note={total.rate === null ? 'no registers' : undefined} />
    <Stat icon={UserX} tone="risk" label="Absent" value={total.absent} />
    <Stat icon={Clock} tone="amber" label="Late" value={total.late} />
    <Stat icon={CalendarCheck} tone="accent" label="Registers taken" value={`${total.taken} of ${total.sections}`} />
  </Stats>
);

const ClassLastDays: React.FC<{ section: SectionDay; date: string }> = ({ section, date }) => {
  const days = useClassDays(section.id);
  if (!days.data) return null; // ClassMonth beside it shows loading and errors for the same request
  return <LastDays title={`${section.className} ${section.name}`} days={days.data.filter((d) => d.date <= date).slice(-5)} current={date} />;
};

export const StaffAttendance: React.FC = () => {
  const { user } = useAuth();
  const teacher = user?.role === 'TEACHER';
  const [params, setParams] = useSearchParams();
  const today = todayInIndia();
  const asked = params.get('date') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= today ? asked : today;
  const overview = useAttendanceOverview(date);

  const dirty = useRef(false);
  const [waiting, setWaiting] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => dirty.current && e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const go = (next: Record<string, string>) => {
    dirty.current = false;
    setWaiting(null);
    setParams({ ...Object.fromEntries(params), ...next }, { replace: true });
  };
  /** Opens another class or day, after asking when marks here are not saved. */
  const open = (next: Record<string, string>) => (dirty.current ? setWaiting(next) : go(next));

  const sections = overview.data?.sections ?? [];
  // Held still once shown, so saving one class does not jump to the next
  const first = useRef<string | undefined>(undefined);
  first.current ??= (sections.find((s) => !s.taken) ?? sections[0])?.id;
  const section = sections.find((s) => s.id === params.get('section')) ?? sections.find((s) => s.id === first.current);

  if (overview.error && !overview.data) return <ErrorNote error={overview.error} what="attendance" onRetry={() => void overview.refetch()} />;
  const pick = (id: string) => open({ section: id });

  return (
    <>
      <PageHeader
        actions={
          <>
            {date !== today && <Button size="sm" variant="second" className="h-9" onClick={() => open({ date: today })}>Today</Button>}
            <input type="date" aria-label="Day" className={field} value={date} max={today} onChange={(e) => e.target.value && open({ date: e.target.value })} />
          </>
        }
      >
        {dayText(date, { weekday: 'long', day: 'numeric', month: 'long' })}
      </PageHeader>

      {!overview.data ? (
        <Panel><Loading rows={9} label="Loading attendance" /></Panel>
      ) : !section ? (
        <Panel>
          <Empty title={teacher ? 'You have no classes yet' : 'No classes yet'}>
            {teacher ? 'Your classes appear here once the school gives you lessons.' : 'Add classes and sections first, then take attendance here.'}
          </Empty>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {!teacher && <SchoolStats total={overview.data.total} today={date === today} />}
          <Columns
            wide
            side={
              <>
                {teacher ? <MyClasses sections={sections} selected={section.id} onPick={pick} /> : <ClassGrid sections={sections} selected={section.id} onPick={pick} />}
                <BelowLine low={overview.data.low} needed={overview.data.needed} />
              </>
            }
          >
            <Register
              key={`${section.id} ${date}`}
              section={section}
              date={date}
              onDirty={(d) => (dirty.current = d)}
              picker={
                <select aria-label="Class" className={field} value={section.id} onChange={(e) => pick(e.target.value)}>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>{s.className} {s.name}{s.taken ? '' : ', not taken'}</option>
                  ))}
                </select>
              }
            />
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              <ClassMonth section={section} date={date} onPick={(d) => open({ date: d })} />
              {teacher ? <ClassLastDays section={section} date={date} /> : <LastDays title="Whole school" days={overview.data.days} current={date} />}
            </div>
          </Columns>
        </div>
      )}

      <Dialog
        open={Boolean(waiting)}
        onClose={() => setWaiting(null)}
        title="Leave without saving?"
        description="The marks you changed here have not been saved."
        footer={
          <>
            <Button variant="quiet" onClick={() => setWaiting(null)}>Stay here</Button>
            <Button variant="danger" onClick={() => waiting && go(waiting)}>Leave</Button>
          </>
        }
      >
        {null}
      </Dialog>
    </>
  );
};
