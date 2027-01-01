/** The side column of both staff homes: the month, what is coming, and the newest notices. */
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAnnouncements, useExams } from '../../../hooks';
import { EVENT_LOOK } from '../../../lib/tones';
import { timeAgo, todayInIndia } from '../../../lib/utils';
import { DateBlock, Head, Month, type DayMark } from '../../show';
import { Panel } from '../../ui';

const day = (iso: string) => iso.slice(0, 10);
const plain = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const link = 'rounded-lg bg-second px-3 py-1.5 text-xs font-bold text-on-second transition hover:brightness-95';

export const StaffSide: React.FC = () => {
  const navigate = useNavigate();
  const exams = useExams();
  const notices = useAnnouncements();
  const today = todayInIndia();

  const marks: Record<string, DayMark> = {};
  for (const exam of exams.data ?? []) {
    for (let d = new Date(day(exam.startDate)); d <= new Date(day(exam.endDate)); d.setUTCDate(d.getUTCDate() + 1)) {
      if (d.getUTCDay() !== 0) marks[d.toISOString().slice(0, 10)] = { dot: true, label: exam.name };
    }
  }
  const coming = (exams.data ?? [])
    .filter((e) => day(e.endDate) >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 3);
  const latest = (notices.data ?? []).slice(0, 3);

  return (
    <>
      <Panel className="on-deep bg-deep text-on-deep">
        <Month marks={marks} onDeep onPick={(date) => navigate(`/calendar?day=${date}`)} />
      </Panel>

      <div>
        <Head title="Coming up" action={<Link to="/calendar" className={link}>Calendar</Link>} className="mb-2.5" />
        {coming.length === 0 && (
          <Panel className="text-sm text-muted">{exams.isLoading ? 'Loading exams' : exams.isError ? 'Could not load exams.' : 'No exams are planned yet.'}</Panel>
        )}
        <ul className="grid gap-2.5">
          {coming.map((e) => (
            <li key={e.id}>
              <Link to={`/exams?exam=${e.id}`} className="flex items-center gap-3 rounded-3xl bg-surface px-3 py-2.5 transition hover:bg-second-soft">
                <DateBlock date={e.startDate} tone={EVENT_LOOK.exam.tone} />
                <span className="min-w-0">
                  <b className="block truncate text-heading">{e.name}</b>
                  <span className="text-xs text-muted">{day(e.startDate) <= today ? `On now, until ${plain(e.endDate)}` : `Until ${plain(e.endDate)}`}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {latest.length > 0 && (
        <Panel>
          <Head title="Notices" action={<Link to="/announcements" className={link}>See all</Link>} />
          <ul className="divide-y divide-border">
            {latest.map((n) => (
              <li key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                <b className="block text-sm text-heading">{n.title}</b>
                <span className="text-xs text-muted">
                  {timeAgo(n.createdAt)}
                  {(n.priority === 'URGENT' || n.priority === 'HIGH') && <b className="text-risk">, {n.priority === 'URGENT' ? 'urgent' : 'important'}</b>}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
};
