import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExamPaper, MarkSheet } from '../../../services';
import { examService } from '../../../services';
import { MarksEntry } from './MarksEntry';

const paper = { id: 'p1', className: 'Class 6', subjectName: 'Mathematics', maxMarks: 40, passMarks: 14, students: 2, marksIn: 1 } as ExamPaper;
let saved: MarkSheet;

beforeEach(() => {
  saved = {
    paperId: 'p1', maxMarks: 40, passMarks: 14,
    students: [
      { id: 'asha', name: 'Asha Rao', rollNumber: '1', section: 'A', marksObtained: 30 },
      { id: 'ravi', name: 'Ravi Das', rollNumber: '2', section: 'A', marksObtained: null },
    ],
  };
  vi.spyOn(examService, 'getMarkSheet').mockImplementation(async () => structuredClone(saved));
});

const open = async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MarksEntry paper={paper} onClose={() => {}} />
    </QueryClientProvider>,
  );
  return { asha: await screen.findByLabelText('Marks for Asha Rao'), ravi: screen.getByLabelText('Marks for Ravi Das') };
};
const saveButton = () => screen.getByRole('button', { name: /^Save/ });

describe('entering marks', () => {
  it('moves down with Enter and shows the grade while typing', async () => {
    const { asha, ravi } = await open();
    asha.focus();
    fireEvent.keyDown(asha, { key: 'Enter' });
    expect(document.activeElement).toBe(ravi);
    fireEvent.change(ravi, { target: { value: '37' } });
    expect(screen.getByText('A+')).toBeTruthy();
  });

  it('will not save a mark above the maximum', async () => {
    const { ravi } = await open();
    fireEvent.change(ravi, { target: { value: '41' } });
    expect(screen.getByText('At most 40')).toBeTruthy();
    expect(saveButton()).toHaveProperty('disabled', true);
  });

  it('sends only what changed, and keeps it unsaved when the server refuses', async () => {
    const send = vi.spyOn(examService, 'submitMarks').mockRejectedValueOnce(new Error('No'));
    const { ravi } = await open();
    fireEvent.change(ravi, { target: { value: '20' } });
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveButton()).toHaveProperty('disabled', false));
    expect(send.mock.calls[0][0]).toEqual({ examSubjectId: 'p1', marks: [{ studentId: 'ravi', marksObtained: 20 }] });
    expect(screen.getByText('1 not saved yet')).toBeTruthy();

    send.mockImplementationOnce(async () => {
      saved.students[1].marksObtained = 20;
      return { success: true, count: 1 };
    });
    fireEvent.click(saveButton());
    expect(await screen.findByText('Every mark is saved')).toBeTruthy();
  });
});
