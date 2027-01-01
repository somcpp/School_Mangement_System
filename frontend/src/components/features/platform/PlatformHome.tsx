/** The platform admin's home: schools that need a look first, then every school and its plan. */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, CircleCheck, GraduationCap, Hourglass, School } from 'lucide-react';
import { usePlatformOverview, useSchoolList } from '../../../hooks';
import { dayMonth } from '../../../lib/dates';
import { Columns, DateBlock, Donut, Head, IconDot, Row, Rows, Stat, Stats } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel } from '../../ui';
import { SchoolDrawer } from './SchoolDrawer';
import { SchoolTable } from './SchoolTable';
import { PLANS, concernText } from './words';

const link = 'rounded-lg bg-second px-3 py-1.5 text-xs font-bold text-on-second transition hover:brightness-95';

export const PlatformHome: React.FC = () => {
  const overview = usePlatformOverview();
  const schools = useSchoolList({ pageSize: 8 });
  const [open, setOpen] = useState<string | null>(null);

  if (overview.isError) return <ErrorNote error={overview.error} what="the platform" onRetry={() => void overview.refetch()} />;
  if (!overview.data) {
    return (
      <Panel>
        <Loading rows={9} />
      </Panel>
    );
  }
  const { stats, attention, attentionCount, plans, newest } = overview.data;
  const onPlan = plans.reduce((sum, p) => sum + p.count, 0);

  return (
    <>
      <Stats>
        <Stat label="Schools" value={stats.schools} note={`${stats.active} active`} icon={School} to="/admin/schools" />
        <Stat label="Need a look" value={attentionCount} icon={attentionCount ? CircleAlert : CircleCheck} tone={attentionCount ? 'risk' : 'ok'} />
        <Stat label="Students" value={stats.students.toLocaleString('en-IN')} note={`${stats.teachers} teachers`} icon={GraduationCap} />
        <Stat label="On a trial" value={stats.trial} icon={Hourglass} tone="accent" />
      </Stats>
      <div className="mt-4">
        <Columns
          side={
            <>
              {onPlan > 0 && (
                <Panel>
                  <Head title="Plans in use" action={<Link to="/admin/subscriptions" className={link}>Plans</Link>} />
                  <Donut
                    label="Plans in use"
                    middle={String(onPlan)}
                    note={onPlan === 1 ? 'school' : 'schools'}
                    slices={plans.map((p) => ({ name: PLANS[p.plan].name, value: p.count, tone: PLANS[p.plan].tone }))}
                  />
                </Panel>
              )}
              <Panel>
                <Head title="Newest schools" />
                <Rows>
                  {newest.map((s) => (
                    <Row key={s.id} lead={<DateBlock date={s.createdAt} tone="second" />} title={s.name} note={`Joined ${dayMonth(s.createdAt)}`} />
                  ))}
                </Rows>
              </Panel>
            </>
          }
        >
          <section className="on-deep rounded-3xl bg-deep p-4.5 text-on-deep">
            <h2 className="text-lg font-bold">{attention.length ? 'Schools that need a look' : 'Every school is in order'}</h2>
            {attention.length === 0 ? (
              <p className="mt-1 text-sm text-deep-quiet">No plan is ending in the next 14 days, no school is suspended, and none is close to its student limit.</p>
            ) : (
              <ul className="mt-2 divide-y divide-deep-line">
                {attention.map((c) => {
                  const { text, icon, tone } = concernText(c);
                  return (
                    <li key={c.schoolId} className="flex items-center gap-3 py-2.5">
                      <IconDot icon={icon} tone={tone} />
                      <span className="min-w-0 flex-1">
                        <b className="block text-sm">{c.name}</b>
                        <span className="text-xs text-deep-quiet">{text}</span>
                      </span>
                      <Button size="sm" variant="accent" aria-label={`Open ${c.name}`} onClick={() => setOpen(c.schoolId)}>
                        Open
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <Panel>
            <Head title="Schools" action={<Link to="/admin/schools" className={link}>See all</Link>} />
            {schools.isError ? (
              <ErrorNote error={schools.error} what="the schools" onRetry={() => void schools.refetch()} />
            ) : !schools.data ? (
              <Loading rows={5} />
            ) : schools.data.schools.length === 0 ? (
              <Empty title="No schools yet">Add the first one from Schools.</Empty>
            ) : (
              <SchoolTable schools={schools.data.schools} onOpen={setOpen} />
            )}
          </Panel>
        </Columns>
      </div>
      {open && <SchoolDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  );
};
