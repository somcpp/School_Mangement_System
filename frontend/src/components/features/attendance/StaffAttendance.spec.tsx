import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { submit, useAttendanceSheet, role } = vi.hoisted(() => ({ submit: vi.fn(), useAttendanceSheet: vi.fn(), role: { now: 'TEACHER' } }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { role: role.now } }) }));
const section = (id: string, name: string, taken: boolean) => ({ id, name, classId: 'c9', className: 'Class 9', students: 2, taken, absent: 0, rate: taken ? 100 : null });
const overview = {
  date: '2026-12-01', needed: 75, days: [], low: [{ id: 'z', name: 'Zoya Sen', className: 'Class 9 A', rate: 61.2 }],
  total: { rate: null, present: 0, absent: 0, late: 0, taken: 1, sections: 2 },
  sections: [section('s9b', 'B', true), section('s9', 'A', false)],
};
vi.mock('../../../hooks', () => ({
  useAttendanceOverview: () => ({ data: overview }),
  useClassDays: () => ({ data: [] }),
  useAcademicYears: () => ({ data: [{ id: 'y1', isCurrent: true }] }),
  useAttendanceSheet,
  useSubmitAttendance: () => ({ mutate: submit, isPending: false }),
}));

import { StaffAttendance } from './StaffAttendance';

const student = (studentId: string, name: string, rollNumber: string) => ({ studentId, name, rollNumber, admissionNo: rollNumber, status: null, reason: null });
const sheet = { isMarked: false, students: [student('asha', 'Asha Rao', '1'), student('ravi', 'Ravi Das', '2')] };
const show = (at = '/attendance') => render(<MemoryRouter initialEntries={[at]}><StaffAttendance /></MemoryRouter>);
const button = (name: RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;

describe('StaffAttendance', () => {
  beforeEach(() => {
    submit.mockClear();
    role.now = 'TEACHER';
    useAttendanceSheet.mockImplementation((_d: string, _c: string, id: string) => (id === 's9' ? { data: sheet } : { isLoading: true }));
  });

  it('opens the first class still to be taken, and saves everyone, including those the search hides', () => {
    show();
    expect(button(/^save$/i).disabled).toBe(true); // nobody is marked for them
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'asha' } });
    expect(screen.queryByText('Ravi Das')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Asha Rao, Absent' }));
    fireEvent.click(button(/the rest are present/i));
    fireEvent.click(button(/^save$/i));
    expect(submit.mock.calls[0][0].records).toEqual([
      { studentId: 'asha', status: 'ABSENT', reason: undefined },
      { studentId: 'ravi', status: 'PRESENT', reason: undefined },
    ]);
  });

  it('says saved only after the server confirms', () => {
    show();
    fireEvent.click(button(/all present/i));
    fireEvent.click(button(/^save$/i));
    expect(screen.getByText('Not saved yet')).toBeTruthy();
  });

  it('asks before leaving marks that are not saved', () => {
    show();
    fireEvent.click(screen.getByRole('radio', { name: 'Asha Rao, Late' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Class' }), { target: { value: 's9b' } });
    const ask = screen.getByRole('dialog');
    expect(screen.getAllByText('Asha Rao').length).toBeTruthy();
    fireEvent.click(within(ask).getByRole('button', { name: 'Leave' }));
    expect(screen.queryByText('Asha Rao')).toBeNull();
  });

  it('opens the class in the address, and shows an admin every class', () => {
    role.now = 'SCHOOL_ADMIN';
    show('/attendance?section=s9b');
    expect(screen.getByRole('button', { name: 'Class 9 B, 100%' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Class 9 A, not taken' })).toBeTruthy();
    expect(screen.getByText('None yet')).toBeTruthy(); // no records is not 100%
    expect(screen.getByText('61.2%')).toBeTruthy();
  });
});
