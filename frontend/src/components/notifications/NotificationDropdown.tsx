/**
 * @file NotificationDropdown.tsx
 * @description The bell in the top bar: unread count and the latest notifications.
 */
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';
import { timeAgo } from '../../lib/utils';
import { Empty } from '../ui';
import { Popover } from '../layout/Popover';

export const NotificationDropdown: React.FC = () => {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const navigate = useNavigate();

  return (
    <Popover
      label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
      button={
        <>
          <Bell className="size-4.5" aria-hidden />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-strong px-1 text-xs font-bold text-on-strong">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </>
      }
      className="p-0 sm:w-88"
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="text-sm font-bold">Notifications</h2>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllAsRead} className="text-xs font-semibold text-link hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <Empty title="Nothing new">Notices, homework and fee reminders appear here.</Empty>
          ) : (
            <ul className="max-h-80 overflow-y-auto px-2">
              {notifications.slice(0, 8).map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.isRead) markAsRead(n.id);
                      if (n.link) {
                        close();
                        navigate(n.link);
                      }
                    }}
                    className="flex w-full gap-2.5 rounded-xl px-2 py-2.5 text-left hover:bg-surface-raised"
                  >
                    <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${n.isRead ? '' : 'bg-strong'}`} />
                    <span className="min-w-0 flex-1">
                      <span className={`block ${n.isRead ? '' : 'font-bold'}`}>
                        {n.title}
                        {!n.isRead && <span className="sr-only"> (unread)</span>}
                      </span>
                      <span className="line-clamp-2 text-xs text-muted">{n.message}</span>
                      <span className="text-xs text-muted">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/notifications"
            className="mt-1 block rounded-b-2xl border-t border-border py-3 text-center text-xs font-bold text-link hover:underline"
          >
            See all
          </Link>
        </>
      )}
    </Popover>
  );
};
