import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { submit, useAttendanceSheet } = vi.hoisted(() => ({ submit: vi.fn(), useAttendanceSheet: vi.fn() }));
vi.mock('../../../hooks', () => ({
  useMyClasses: () => ({ data: [{ id: 'c9', name: 'Class 9', sections: [{ id: 's9', name: 'A' }, { id: 's9b', name: 'B' }] }] }),
  useAcademicYears: () => ({ data: [{ id: 'y1', isCurrent: true }] }),
  useAttendanceSheet,
  useSubmitAttendance: () => ({ mutate: submit, isPending: false }),
}));

import { TeacherClassAttendanceView } from './TeacherClassAttendanceView';

// The shape GET /attendance returns
const sheet = {
  students: [
    { studentId: 'asha', name: 'Asha Rao', rollNumber: 1, admissionNo: 'A1', status: 'PRESENT', reason: null },
    { studentId: 'ravi', name: 'Ravi Das', rollNumber: 2, admissionNo: 'A2', status: 'PRESENT', reason: null },
  ],
};

describe('TeacherClassAttendanceView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const loaded = { data: sheet };
    const loading = { data: undefined };
    useAttendanceSheet.mockImplementation((_date: string, _class: string, section: string) => (section === 's9' ? loaded : loading));
  });

  it('shows the class and saves everyone, including students hidden by the search', () => {
    render(<TeacherClassAttendanceView />);
    expect(screen.getByText('Ravi Das')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText(/search by roll/i), { target: { value: 'asha' } });
    expect(screen.queryByText('Ravi Das')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'A' }));
    fireEvent.click(screen.getByRole('button', { name: /save attendance/i }));
    expect(submit.mock.calls[0][0].records).toEqual([
      { studentId: 'asha', status: 'ABSENT', reason: undefined },
      { studentId: 'ravi', status: 'PRESENT', reason: undefined },
    ]);
  });

  it('never keeps one section on screen while another loads', () => {
    render(<TeacherClassAttendanceView />);
    fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 's9b' } });
    expect(screen.queryByText('Asha Rao')).toBeNull();
    expect((screen.getByRole('button', { name: /save attendance/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});
