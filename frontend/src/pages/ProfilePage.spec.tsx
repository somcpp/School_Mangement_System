import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProfilePage } from './ProfilePage';
import { api } from '../lib/api';

const logout = vi.fn().mockResolvedValue(undefined);
const user = {
  id: 'u1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'STUDENT',
  school: { id: 's1', name: 'Hill School', code: 'HILL', status: 'ACTIVE' },
  studentProfile: {
    admissionNo: 'ADM-7',
    enrollments: [{ rollNumber: '12', class: { name: 'Class 8' }, section: { name: 'B' }, academicYear: { name: '2026-2027' } }],
  },
};

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user, logout, updateUser: vi.fn() }) }));

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfilePage />
    </QueryClientProvider>
  );

const fill = (current: string, next: string, again: string) => {
  fireEvent.change(screen.getByLabelText('Current password'), { target: { value: current } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: next } });
  fireEvent.change(screen.getByLabelText('New password again'), { target: { value: again } });
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
};

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    logout.mockClear();
  });

  it('shows what the school has on record and leaves out what it has not', () => {
    open();
    expect(screen.getByText('Class 8 B')).toBeTruthy();
    expect(screen.getByText('ADM-7')).toBeTruthy();
    expect(screen.queryByText('Designation')).toBeNull();
  });

  it('does not send two different new passwords', () => {
    const post = vi.spyOn(api, 'post');
    open();
    fill('old-secret', 'new-secret-1', 'new-secret-2');
    expect(screen.getByText('The two new passwords are different.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('signs out only after the server has changed the password', async () => {
    vi.spyOn(api, 'post').mockRejectedValueOnce('Current password is incorrect').mockResolvedValueOnce({ data: {} });
    open();
    fill('wrong', 'new-secret-1', 'new-secret-1');
    expect(await screen.findByText('Current password is incorrect')).toBeTruthy();
    expect(logout).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() => expect(logout).toHaveBeenCalled());
  });
});
