import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationDropdown } from './NotificationDropdown';

const markAsRead = vi.fn();
let state: Record<string, unknown>;
vi.mock('../../context/NotificationContext', () => ({ useNotifications: () => state }));

const open = () => {
  render(
    <MemoryRouter>
      <NotificationDropdown />
    </MemoryRouter>
  );
  fireEvent.click(screen.getByRole('button'));
};

describe('NotificationDropdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const base = { message: '', type: 'FEE', createdAt: new Date().toISOString() };
    state = {
      unreadCount: 1,
      markAsRead,
      markAllAsRead: vi.fn(),
      notifications: [
        { ...base, id: 'n1', title: 'Maths homework is due', isRead: false },
        { ...base, id: 'n2', title: 'Fee received', isRead: true },
      ],
    };
  });

  it('says how many are unread and lists them', () => {
    open();
    expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeDefined();
    expect(screen.getByText('Maths homework is due')).toBeDefined();
    expect(screen.getByText('Fee received')).toBeDefined();
  });

  it('marks only an unread one as read when opened', () => {
    open();
    fireEvent.click(screen.getByText('Fee received'));
    expect(markAsRead).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Maths homework is due'));
    expect(markAsRead).toHaveBeenCalledWith('n1');
  });

  it('closes on Escape', () => {
    open();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Fee received')).toBeNull();
  });

  it('shows an empty message', () => {
    state = { ...state, notifications: [], unreadCount: 0 };
    open();
    expect(screen.getByText('Nothing new')).toBeDefined();
  });
});
