/** What each plan costs and who is on it, and when each school's plan runs out. */
import React, { useState } from 'react';
import { usePlatformOverview, useSchools, useSubscriptionPlans } from '../../../hooks';
import { daysUntil, fromToday, fullDate } from '../../../lib/dates';
import { rupees } from '../../../lib/money';
import { cn } from '../../../lib/utils';
import { Chain, Head } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel, Pill, Tabs } from '../../ui';
import { SchoolDrawer } from './SchoolDrawer';
import { PLANS } from './words';

export const PlatformPlans: React.FC = () => {
  const plans = useSubscriptionPlans();
  const overview = usePlatformOverview();
  const schools = useSchools();
  const [cycle, setCycle] = useState<'month' | 'year'>('month');
  const [open, setOpen] = useState<string | null>(null);
  const used = (id: string) => overview.data?.plans.find((p) => p.plan === id)?.count ?? 0;
  const most = Math.max(0, ...(overview.data?.plans.map((p) => p.count) ?? []));
  const ending = (schools.data?.schools ?? []).filter((s) => s.planEndsAt).sort((a, b) => a.planEndsAt!.localeCompare(b.planEndsAt!));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">The prices schools see when they sign up. Plans differ only in size.</p>
        <Tabs
          label="Price for"
          value={cycle}
          onChange={setCycle}
          options={[
            { value: 'month', label: 'Monthly' },
            { value: 'year', label: 'Yearly' },
          ]}
          className="bg-surface"
        />
      </div>
      {plans.isError ? (
        <ErrorNote error={plans.error} what="the plans" onRetry={() => void plans.refetch()} />
      ) : !plans.data ? (
        <Panel>
          <Loading rows={4} />
        </Panel>
      ) : (
        <ul className="grid gap-4 md:grid-cols-3">
          {plans.data.map((p) => {
            const main = most > 0 && used(p.id) === most;
            return (
              <li key={p.id} className={cn('rounded-3xl p-5', main ? 'on-deep bg-deep text-on-deep' : 'bg-surface')}>
                <h2 className="text-base font-bold">{p.name}</h2>
                <p className={cn('text-xs', main ? 'text-deep-quiet' : 'text-muted')}>{p.description}</p>
                <p className="mt-4 text-[27px] leading-tight font-bold tracking-[-0.02em]">
                  {rupees(cycle === 'month' ? p.monthlyPrice : p.annualPrice)}
                  <span className={cn('ml-1.5 text-xs font-semibold tracking-normal', main ? 'text-deep-quiet' : 'text-muted')}>a {cycle}</span>
                </p>
                <p className="mt-1 text-sm">Up to {p.maxStudents.toLocaleString('en-IN')} students</p>
                {overview.data && (
                  <Pill tone={main ? 'accent' : 'second'} className="mt-4">
                    {used(p.id)} {used(p.id) === 1 ? 'school' : 'schools'}
                  </Pill>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Panel>
        <Head title="When each plan ends" note="Soonest first" />
        {schools.isError ? (
          <ErrorNote error={schools.error} what="the schools" onRetry={() => void schools.refetch()} />
        ) : !schools.data ? (
          <Loading rows={4} />
        ) : ending.length === 0 ? (
          <Empty title="No school has a plan yet" />
        ) : (
          <Chain
            label="When each plan ends, soonest first"
            steps={ending.map((s) => {
              const days = daysUntil(s.planEndsAt!);
              return {
                id: s.id,
                title: s.name,
                note: `${s.currentPlan ? PLANS[s.currentPlan].name : 'Plan'}, ${days < 0 ? 'ended' : 'ends'} ${fullDate(s.planEndsAt!)}`,
                tone: days < 0 ? ('risk' as const) : days <= 14 ? ('amber' as const) : ('ok' as const),
                end: (
                  <span className="flex items-center gap-2.5">
                    <Pill tone={days < 0 ? 'risk' : days <= 14 ? 'accent' : 'quiet'}>{fromToday(s.planEndsAt!)}</Pill>
                    <Button size="sm" variant="second" aria-label={`Open ${s.name}`} onClick={() => setOpen(s.id)}>
                      Open
                    </Button>
                  </span>
                ),
              };
            })}
          />
        )}
      </Panel>
      {open && <SchoolDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
};
