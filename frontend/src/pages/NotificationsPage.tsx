/**
 * @file NotificationsPage.tsx
 * @description Everything sent to this person, joined up day by day, newest first.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck, Send, Trash2, Volume2 } from 'lucide-react';
import { SendDialog } from '../components/features/notifications/SendDialog';
import { KINDS, kindOf, type Kind } from '../components/features/notifications/words';
import { Chain, Columns, Head, Hero, IconDot, type ChainStep } from '../components/show';
import { Button, Empty, ErrorNote, Loading, Panel, Pill } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { dayKey, daysUntil, weekdayDate } from '../lib/dates';
import { cn } from '../lib/utils';
import type { NotificationItem } from '../types';

const dayName = (date: string) => ({ 0: 'Today', [-1]: 'Yesterday' })[daysUntil(date)] ?? weekdayDate(date);
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });

const Setting: React.FC<{ icon: typeof Bell; name: string; on: boolean; onToggle: () => void }> = ({ icon: Icon, name, on, onToggle }) => (
  <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="flex w-full items-center gap-3 rounded-lg py-2 text-left text-sm">
    <Icon className="size-4 text-muted" aria-hidden />
    <span className="flex-1">{name}</span>
    <span aria-hidden className={cn('flex h-5 w-9 rounded-full p-0.5 transition-colors', on ? 'bg-strong' : 'bg-border-dark')}>
      <i className={cn('size-4 rounded-full bg-surface transition-transform', on && 'translate-x-4')} />
    </span>
  </button>
);

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const role = useAuth().user?.role;
  const bell = useNotifications();
  const { notifications, unreadCount } = bell;
  const [kind, setKind] = useState<Kind | 'all' | 'unread'>('all');
  const [sending, setSending] = useState(false);

  const shown = notifications.filter((n) => kind === 'all' || (kind === 'unread' ? !n.isRead : kindOf(n) === kind));
  const days = new Map<string, NotificationItem[]>();
  for (const n of shown) days.set(dayKey(n.createdAt), [...(days.get(dayKey(n.createdAt)) ?? []), n]);

  const open = (n: NotificationItem) => {
    if (!n.isRead) void bell.markAsRead(n.id);
    if (n.link) navigate(n.link);
  };
  const stepOf = (n: NotificationItem): ChainStep => ({
    id: n.id,
    when: timeOf(n.createdAt),
    tone: KINDS[kindOf(n)].tone,
    title: (
      <span className="flex flex-wrap items-center gap-2">
        {n.title}
        {!n.isRead && <Pill tone="accent">New</Pill>}
      </span>
    ),
    note: n.message,
    end: (
      <span className="flex items-center gap-1">
        {(n.link || !n.isRead) && (
          <Button size="sm" variant="second" aria-label={`${n.link ? 'Open' : 'Mark as read'}: ${n.title}`} onClick={() => open(n)}>
            {n.link ? 'Open' : 'Got it'}
          </Button>
        )}
        <Button size="sm" variant="quiet" aria-label={`Delete ${n.title}`} onClick={() => void bell.deleteNotification(n.id)}>
          <Trash2 aria-hidden />
        </Button>
      </span>
    ),
  });

  const choice = (value: typeof kind, name: string, count: number, lead: React.ReactNode) => (
    <li key={value}>
      <button
        type="button"
        aria-pressed={kind === value}
        onClick={() => setKind(value)}
        className={cn('flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm transition-colors', kind === value ? 'bg-second-soft font-bold' : 'hover:bg-surface-raised')}
      >
        {lead}
        <span className="flex-1">{name}</span>
        <span className="text-xs text-muted">{count}</span>
      </button>
    </li>
  );

  if (bell.failed && notifications.length === 0) {
    return <ErrorNote error={bell.failed} what="your notifications" onRetry={() => void bell.refreshNotifications()} />;
  }

  return (
    <>
      <Columns
        side={
          <>
            <Panel>
              <Head title="Show" className="mb-2" />
              <ul className="-mx-2 grid gap-0.5">
                {choice('all', 'All', notifications.length, <IconDot icon={Bell} size={30} />)}
                {choice('unread', 'New', unreadCount, <IconDot icon={BellRing} tone="accent" size={30} />)}
                {(Object.keys(KINDS) as Kind[]).map((k) => {
                  const count = notifications.filter((n) => kindOf(n) === k).length;
                  return count > 0 ? choice(k, KINDS[k].name, count, <IconDot icon={KINDS[k].icon} tone={KINDS[k].tone} size={30} />) : null;
                })}
              </ul>
            </Panel>
            <Panel>
              <Head title="How you hear about them" className="mb-1.5" />
              <Setting icon={Volume2} name="A short sound" on={bell.soundEnabled} onToggle={bell.toggleSound} />
              <p className="text-xs text-muted">Plays while SchoolHub is open, when something new arrives.</p>
            </Panel>
          </>
        }
      >
        <Hero
          kicker="Waiting for you"
          title={unreadCount === 0 ? 'You are up to date' : `${unreadCount} new ${unreadCount === 1 ? 'notification' : 'notifications'}`}
          actions={
            (unreadCount > 0 || role === 'SCHOOL_ADMIN') && (
              <>
                {unreadCount > 0 && (
                  <Button variant="accent" onClick={() => void bell.markAllAsRead()}>
                    <CheckCheck aria-hidden />
                    Mark all as read
                  </Button>
                )}
                {role === 'SCHOOL_ADMIN' && (
                  <Button variant="deep" onClick={() => setSending(true)}>
                    <Send aria-hidden />
                    Send a message
                  </Button>
                )}
              </>
            )
          }
        />
        {bell.loading && notifications.length === 0 ? (
          <Panel>
            <Loading rows={6} />
          </Panel>
        ) : days.size === 0 ? (
          <Panel>
            <Empty title={kind === 'all' ? 'Nothing here yet' : 'Nothing of this kind'}>
              {kind === 'all' ? 'Results, homework, attendance and notices meant for you will show here.' : undefined}
            </Empty>
          </Panel>
        ) : (
          [...days].map(([date, list]) => (
            <Panel key={date}>
              <Head title={dayName(date)} note={`${list.length}`} className="mb-1.5" />
              <Chain label={dayName(date)} steps={list.map(stepOf)} />
            </Panel>
          ))
        )}
        {notifications.length >= 30 && <p className="text-center text-xs text-muted">These are your newest 30.</p>}
      </Columns>
      {sending && <SendDialog onClose={() => setSending(false)} />}
    </>
  );
};

export default NotificationsPage;
