/** Handing in, marking and setting homework: nothing is called done before the server says so. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Assignment, ClassItem } from '../../../types';
import { classChoices } from './classChoice';
import { HandInForm } from './HandInForm';
import { toHomework } from './homework';
import { MarkingDrawer } from './MarkingDrawer';
import { SetHomeworkDialog } from './SetHomeworkDialog';

const mocks = vi.hoisted(() => ({ submit: vi.fn(), grade: vi.fn(), create: vi.fn(), homework: {} as unknown, classes: [] as unknown[] }));
const mutation = (mutate: unknown, error?: unknown) => ({ mutate, isPending: false, isError: Boolean(error), error });
vi.mock('../../../hooks', () => ({
  useSubmitAssignment: () => mutation(mocks.submit),
  useGradeSubmission: () => mutation(mocks.grade),
  useCreateAssignment: () => mutation(mocks.create, { isAxiosError: true, response: { data: { error: { message: 'You do not teach this class' } } } }),
  useAssignment: () => ({ data: mocks.homework }),
  useMyClasses: () => ({ data: mocks.classes }),
}));
vi.mock('../../../services/upload.service', () => ({ uploadService: { uploadFile: vi.fn(), deleteFile: vi.fn(), getFileUrl: (u: string) => u } }));

const work = (id: string, firstName: string) => ({
  id, assignmentId: 'a1', studentId: id, submittedAt: '2026-11-18', status: 'SUBMITTED', content: `${firstName} did it`, student: { id, admissionNo: id, firstName, lastName: 'Test' },
});
const homework = {
  id: 'a1', title: 'Lab report', description: 'Write it up', dueDate: '2099-01-01', maxMarks: 20, subject: { name: 'Science' },
  submissions: [work('s1', 'Asha'), work('s2', 'Ravi')], missing: [{ id: 's3', firstName: 'Meera', lastName: 'Test' }],
} as unknown as Assignment;
const classes = [{ id: 'c6', name: 'Class 6', sections: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], classSubjects: [{ id: 'x', subject: { id: 'm', name: 'Maths' } }] }] as unknown as ClassItem[];

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  [mocks.submit, mocks.grade, mocks.create].forEach((m) => m.mockReset());
  mocks.homework = homework;
  mocks.classes = classes;
});

describe('handing in', () => {
  it('needs a file or a note, and closes only when the server has saved it', () => {
    const onDone = vi.fn();
    render(<HandInForm item={toHomework({ ...homework, submissions: [] })} onDone={onDone} />);
    press(/hand in/i);
    expect(screen.getByText(/add a file or write a short note/i)).toBeTruthy();
    expect(mocks.submit).not.toHaveBeenCalled();

    type(/note to the teacher/i, '  Graph is in my notebook ');
    press(/hand in/i);
    expect(mocks.submit).toHaveBeenCalledWith({ assignmentId: 'a1', payload: { content: 'Graph is in my notebook', attachmentUrl: undefined } }, expect.any(Object));
    expect(onDone).not.toHaveBeenCalled();
    mocks.submit.mock.calls[0][1].onSuccess();
    expect(onDone).toHaveBeenCalled();
  });
});

describe('marking', () => {
  it('refuses marks above the most allowed, and moves to the next student after saving', async () => {
    render(<MarkingDrawer id="a1" onClose={vi.fn()} />);
    expect(screen.getByText('Asha did it')).toBeTruthy();
    expect(screen.getByText('Meera Test')).toBeTruthy();

    type(/marks out of 20/i, '21');
    press(/save and go/i);
    expect(screen.getByText('Enter marks from 0 to 20')).toBeTruthy();
    expect(mocks.grade).not.toHaveBeenCalled();

    type(/marks out of 20/i, '17.5');
    press(/save and go/i);
    expect(mocks.grade).toHaveBeenCalledWith({ submissionId: 's1', payload: { marksObtained: 17.5, feedback: undefined } }, expect.any(Object));
    expect(screen.queryByText('Ravi did it')).toBeNull();
    mocks.grade.mock.calls[0][1].onSuccess();
    expect(await screen.findByText('Ravi did it')).toBeTruthy();
  });
});

describe('setting homework', () => {
  it('offers each section, and the whole class only for notes', () => {
    expect(classChoices(classes).map((c) => c.name)).toEqual(['Class 6 A, Maths', 'Class 6 B, Maths']);
    expect(classChoices(classes, true)[0]).toMatchObject({ name: 'Class 6, all sections, Maths', sectionId: undefined });
  });

  it('checks the form, sends the chosen section, and shows what the server says', () => {
    const onClose = vi.fn();
    render(<SetHomeworkDialog open onClose={onClose} />);
    press(/set homework/i);
    expect(screen.getByText('Give it a title')).toBeTruthy();
    expect(mocks.create).not.toHaveBeenCalled();

    type(/^for$/i, 'c6:b:m');
    type(/title/i, 'Fractions');
    type(/what to do/i, 'Questions 1 to 5');
    press(/set homework/i);
    expect(mocks.create.mock.calls[0][0]).toMatchObject({ classId: 'c6', sectionId: 'b', subjectId: 'm', title: 'Fractions', maxMarks: 20 });
    expect(screen.getByText('You do not teach this class')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
