import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { studentService, teacherService } from '../../services';
import { Search } from './Search';

let role = 'SCHOOL_ADMIN';
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Meera Rao', role } }) }));
vi.mock('../../services', () => ({
  studentService: { getStudents: vi.fn() },
  teacherService: { getTeachers: vi.fn() },
}));

const Where = () => {
  const { pathname, search } = useLocation();
  return <output>{pathname + search}</output>;
};
const onClose = vi.fn();
const openSearch = () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <Search open onClose={onClose} />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return screen.getByRole('combobox');
};

describe('Search', () => {
  beforeEach(() => {
    role = 'SCHOOL_ADMIN';
    vi.clearAllMocks();
    vi.mocked(studentService.getStudents).mockResolvedValue([
      { id: 's1', name: 'Aarav Sharma', admissionNo: 'ADM-7', class: 'Class 7', section: 'Section A' } as never,
    ]);
    vi.mocked(teacherService.getTeachers).mockResolvedValue([]);
  });

  it('finds a page by another word for it and opens it with Enter', () => {
    const box = openSearch();
    fireEvent.change(box, { target: { value: 'roll call' } });
    expect(screen.getByRole('option').textContent).toBe('Attendance');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe('/attendance');
    expect(onClose).toHaveBeenCalled();
  });

  it('finds real students and opens the one chosen', async () => {
    const box = openSearch();
    fireEvent.change(box, { target: { value: 'aarav' } });
    fireEvent.click(await screen.findByText('Aarav Sharma'));
    expect(studentService.getStudents).toHaveBeenCalledWith({ search: 'aarav', pageSize: 6 });
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe('/students?find=ADM-7');
  });

  it('never looks up people for a student, or shows pages they cannot open', async () => {
    role = 'STUDENT';
    const box = openSearch();
    expect(screen.queryByText('Teachers')).toBeNull();
    fireEvent.change(box, { target: { value: 'aarav' } });
    expect(await screen.findByText('Nothing found for "aarav"')).toBeDefined();
    expect(studentService.getStudents).not.toHaveBeenCalled();
  });

  it('says so when the server refuses', async () => {
    vi.mocked(studentService.getStudents).mockRejectedValue(new Error('x'));
    fireEvent.change(openSearch(), { target: { value: 'aarav' } });
    expect((await screen.findByRole('alert')).textContent).toContain('Something went wrong');
  });
});
