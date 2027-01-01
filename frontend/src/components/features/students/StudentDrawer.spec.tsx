import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudentDetail } from '../../../types';
import { StudentDrawer } from './StudentDrawer';

const detail = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('../../../hooks', () => ({ useStudentDetail: () => ({ data: detail.current, error: null, refetch: vi.fn() }) }));

const student: StudentDetail = {
  student: {
    id: 's1',
    admissionNo: 'ADM-7',
    fullName: 'Asha Rao',
    dateOfBirth: '2014-01-01',
    gender: 'FEMALE',
    bloodGroup: null,
    emergencyContact: null,
    address: null,
    status: 'ACTIVE',
    avatarUrl: null,
    parent: null,
    activeEnrollment: null,
    recentAttendance: [],
    recentResults: [],
  },
  stats: { attendancePercentage: null, totalAttendanceDays: 0, attendanceCounts: [], totalFees: 1000, paidFees: 250, pendingFees: 750 },
};
const open = () =>
  render(
    <MemoryRouter>
      <StudentDrawer id="s1" onClose={vi.fn()} />
    </MemoryRouter>
  );

describe('StudentDrawer', () => {
  beforeEach(() => {
    detail.current = student;
  });

  it('shows what is still to pay when the server sends fees', () => {
    open();
    expect(screen.getByText('₹750 still to pay')).toBeTruthy();
  });

  it('has no fees part at all when the server leaves them out', () => {
    detail.current = { ...student, stats: { ...student.stats, totalFees: null, paidFees: null, pendingFees: null } };
    open();
    expect(screen.queryByText('Fees')).toBeNull();
  });

  it('says there is no attendance instead of showing 100%', () => {
    open();
    expect(screen.queryByRole('img', { name: /Attendance/ })).toBeNull();
    expect(screen.getByText('No attendance this year yet.')).toBeTruthy();
  });
});
