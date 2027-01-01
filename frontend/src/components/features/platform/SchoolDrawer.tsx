/** One school: its size, plan and admins, with its student limit and a way to suspend it. */
import React, { useState } from 'react';
import { useSchool, useUpdateSchool } from '../../../hooks';
import type { SchoolDetails } from '../../../services';
import { fullDate } from '../../../lib/dates';
import { rupees } from '../../../lib/money';
import { timeAgo } from '../../../lib/utils';
import { Chain, Head, Meter } from '../../show';
import { Avatar, Button, Drawer, ErrorNote, Loading, Pill, TextField, toast } from '../../ui';
import { PLANS, STATES } from './words';

const Details: React.FC<{ school: SchoolDetails }> = ({ school }) => {
  const update = useUpdateSchool();
  const [limit, setLimit] = useState(String(school.maxStudents));
  const [asking, setAsking] = useState(false);
  const { students, teachers, classes } = school._count;
  const suspended = school.status === 'SUSPENDED';
  const change = (data: Parameters<typeof update.mutate>[0]['data'], text: string) =>
    update.mutate(
      { id: school.id, data },
      {
        onSuccess: () => {
          toast.ok(text);
          setAsking(false);
        },
        onError: (error) => toast.error(error),
      }
    );

  return (
    <>
      <div className="on-deep rounded-2xl bg-deep p-4 text-on-deep">
        <p className="flex items-center justify-between gap-3 text-sm text-deep-quiet">
          Students
          <Pill tone={STATES[school.status].pill}>{STATES[school.status].name}</Pill>
        </p>
        <p className="mt-1 mb-3 text-2xl font-bold">
          {students.toLocaleString('en-IN')} <span className="text-sm font-semibold text-deep-quiet">of {school.maxStudents.toLocaleString('en-IN')}</span>
        </p>
        <Meter label="Student places used" tone="accent" value={(students / school.maxStudents) * 100} className="bg-deep-raised" />
        <p className="mt-3 text-xs text-deep-quiet">
          {teachers} teachers, {classes} classes
        </p>
      </div>

      <form
        className="mt-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          change({ maxStudents: Number(limit) }, `${school.name} can now have ${Number(limit).toLocaleString('en-IN')} students`);
        }}
      >
        <TextField className="flex-1" label="Student limit" type="number" min={1} step={1} required value={limit} onChange={(e) => setLimit(e.target.value)} />
        <Button type="submit" variant="second" busy={update.isPending && !asking} disabled={Number(limit) === school.maxStudents}>
          Save
        </Button>
      </form>

      <Head title="Plan" className="mt-6 mb-1" />
      {school.subscriptions.length === 0 ? (
        <p className="text-sm text-muted">No plan yet.</p>
      ) : (
        <Chain
          label="Plans, newest first"
          steps={school.subscriptions.map((s) => ({
            id: s.id,
            title: PLANS[s.plan].name,
            note: `${fullDate(s.startDate)} to ${fullDate(s.endDate)}`,
            tone: PLANS[s.plan].tone,
            end: <b className="text-sm">{Number(s.amount) > 0 ? rupees(Number(s.amount)) : 'Free'}</b>,
          }))}
        />
      )}

      <Head title="Admins" className="mt-6 mb-2" />
      <ul className="grid gap-2.5">
        {school.users.map((u) => (
          <li key={u.id} className="flex items-center gap-2.5">
            <Avatar name={u.name} size={34} />
            <span className="min-w-0 flex-1">
              <b className="block text-sm text-heading">{u.name}</b>
              <a href={`mailto:${u.email}`} className="block truncate text-xs text-link hover:underline">
                {u.email}
              </a>
            </span>
            <span className="text-xs text-muted">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never signed in'}</span>
          </li>
        ))}
      </ul>
      {(school.address || school.phone) && <p className="mt-5 text-xs text-muted">{[school.address, school.phone].filter(Boolean).join(', ')}</p>}

      <div className="mt-6 border-t border-border pt-4">
        {suspended ? (
          <Button busy={update.isPending} onClick={() => change({ status: 'ACTIVE' }, `${school.name} is active again`)}>
            Make active again
          </Button>
        ) : asking ? (
          <div role="group" aria-label="Suspend this school" className="rounded-2xl bg-risk-soft p-4">
            <p className="mb-3 text-sm">Nobody at {school.name} will be able to sign in until you make it active again.</p>
            <div className="flex gap-2">
              <Button variant="danger" busy={update.isPending} onClick={() => change({ status: 'SUSPENDED' }, `${school.name} is suspended`)}>
                Suspend
              </Button>
              <Button variant="quiet" onClick={() => setAsking(false)}>
                Keep it active
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="quiet" className="text-risk" onClick={() => setAsking(true)}>
            Suspend this school
          </Button>
        )}
      </div>
    </>
  );
};

export const SchoolDrawer: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => {
  const query = useSchool(id);
  return (
    <Drawer open onClose={onClose} title={query.data?.name ?? 'School'} description={query.data && `${query.data.code}, joined ${fullDate(query.data.createdAt)}`}>
      {query.isError ? (
        <ErrorNote error={query.error} what="this school" onRetry={() => void query.refetch()} />
      ) : query.data ? (
        <Details key={`${query.data.id}-${query.data.maxStudents}`} school={query.data} />
      ) : (
        <Loading rows={8} />
      )}
    </Drawer>
  );
};
