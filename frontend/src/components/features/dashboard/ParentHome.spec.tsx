import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const child = (id: string, firstName: string) => ({ id, firstName, lastName: 'Sharma', enrollment: { classId: 'c', sectionId: 's', class: { name: 'Class 6' }, section: { name: 'A' } } });
const { state, useNow } = vi.hoisted(() => ({ state: { children: [] as unknown[], error: null as unknown, status: null as string | null, retry: vi.fn() }, useNow: vi.fn() }));
vi.mock('../../show', async (original) => ({ ...(await original<object>()), useNow }));
vi.mock('./StaffSide', () => ({ StaffSide: () => null }));
vi.mock('../../../hooks', async () => {
  const { useState } = await import('react');
  return {
    useSelectedChild: () => {
      const [id, setId] = useState('a');
      return { childrenQuery: { error: state.error, refetch: state.retry }, children: state.children, selectedChildId: id, setSelectedChildId: setId };
    },
    useParentDashboard: () => ({
      data: {
        attendance: { todayStatus: state.status, todayReason: null, presentDays: 44, totalDays: 50, percentage: 88 },
        fees: { outstandingDues: 14500, invoices: [{ id: 'i', balanceAmount: '14500', dueDate: '2020-01-10' }] },
        circulars: [], assignments: [{ id: 'h', title: 'Algebra', subject: 'Maths', dueDate: '2099-01-01', submissionStatus: 'NOT_SUBMITTED' }],
      },
    }),
    useStudentAttendance: () => ({ data: { records: [] } }),
    useStudentResults: () => ({ data: { reportCards: [], upcoming: [] } }),
    useTimetable: () => ({ data: { MONDAY: [{ id: 'l', dayOfWeek: 'MONDAY', periodNumber: 1, startTime: '09:00', endTime: '09:45', subject: { name: 'Science', code: 'S' } }] } }),
  };
});

import { ParentHome } from './ParentHome';

const show = () => render(<MemoryRouter><ParentHome /></MemoryRouter>);

describe('ParentHome', () => {
  beforeEach(() => {
    Object.assign(state, { children: [child('a', 'Rahul'), child('b', 'Asha')], error: null, status: null });
    useNow.mockReturnValue({ day: 'MONDAY', time: '09:10' });
  });

  it('answers whether the child is in school, and only from the register', () => {
    const { unmount } = show();
    expect(screen.getByText('The register is not taken yet')).toBeTruthy();
    unmount();
    state.status = 'ABSENT';
    const second = show();
    expect(screen.getByText('Rahul is not in school today')).toBeTruthy();
    second.unmount();
    state.status = 'LATE';
    show();
    expect(screen.getByText('Rahul is in school')).toBeTruthy();
  });

  it('shows the next school day when there is none today', () => {
    useNow.mockReturnValue({ day: 'SATURDAY', time: '09:10' });
    show();
    expect(screen.getByText('No school today')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Lessons, Monday' })).toBeTruthy();
  });

  it('shows the fee to pay, and switches between children', () => {
    show();
    expect(screen.getByText(/14,500 school fee/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /asha/i }));
    expect(screen.getByRole('button', { name: "Asha's week" })).toBeTruthy();
  });

  it('says so when no child is linked, and offers another try after an error', () => {
    state.children = [];
    const { unmount } = show();
    expect(screen.getByText('No child is linked to your account')).toBeTruthy();
    unmount();
    state.error = new Error('offline');
    show();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(state.retry).toHaveBeenCalled();
  });
});
