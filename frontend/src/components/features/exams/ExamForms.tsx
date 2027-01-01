/**
 * @file ExamForms.tsx
 * @description The office's two forms: a new exam, and a paper on its date sheet.
 */
import React, { useState } from 'react';
import { Button, Dialog, SelectField, TextField, toast } from '../../ui';
import { errorMessage } from '../../../lib/api';
import { useAcademicYears, useAddExamSubject, useClasses, useCreateExam, useSubjects } from '../../../hooks';
import type { ExamSummary } from '../../../services';
import { dayOf } from './exam-view';

const Footer: React.FC<{ form: string; busy: boolean; onClose: () => void; save: string }> = ({ form, busy, onClose, save }) => (
  <>
    <Button variant="plain" onClick={onClose}>Cancel</Button>
    <Button type="submit" form={form} busy={busy}>{save}</Button>
  </>
);

const values = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  return (name: string) => String(data.get(name) ?? '').trim();
};

export const ExamForm: React.FC<{ onClose: () => void; onMade: (id: string) => void }> = ({ onClose, onMade }) => {
  const years = useAcademicYears().data ?? [];
  const create = useCreateExam();
  const [from, setFrom] = useState('');
  const current = years.find((y) => y.isCurrent) ?? years[0];

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    const get = values(e);
    create.mutate(
      { academicYearId: get('year'), name: get('name'), term: get('term') || undefined, startDate: get('from'), endDate: get('to') },
      {
        onSuccess: (exam) => {
          toast.ok(`${exam.name} added. Now add its papers`);
          onMade(exam.id);
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };
  return (
    <Dialog open onClose={onClose} title="New exam" description="Papers are added to its date sheet next." footer={<Footer form="exam-form" busy={create.isPending} onClose={onClose} save="Add exam" />}>
      <form id="exam-form" onSubmit={submit} className="grid grid-cols-2 gap-3.5">
        <TextField className="col-span-2" label="Name" name="name" required minLength={2} maxLength={80} placeholder="Half-Yearly Examination" autoFocus />
        <TextField label="Term (optional)" name="term" maxLength={40} placeholder="Term 1" />
        <SelectField key={current?.id} label="School year" name="year" required defaultValue={current?.id}>
          {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
        </SelectField>
        <TextField label="First day" name="from" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="Last day" name="to" type="date" required min={from || undefined} />
      </form>
    </Dialog>
  );
};

export const PaperForm: React.FC<{ summary: ExamSummary; classId: string; onClose: () => void }> = ({ summary, classId, onClose }) => {
  const classes = useClasses().data ?? [];
  const subjects = useSubjects().data ?? [];
  const add = useAddExamSubject();
  const [chosen, setChosen] = useState(classId);
  const cls = chosen || classes[0]?.id || '';
  const [max, setMax] = useState('100');
  const taken = new Set(summary.papers.filter((p) => p.classId === cls).map((p) => p.subjectId));
  const free = subjects.filter((s) => !taken.has(s.id));
  const first = dayOf(summary.exam.startDate);
  const last = dayOf(summary.exam.endDate);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    const get = values(e);
    add.mutate(
      {
        examId: summary.exam.id,
        data: {
          classId: cls, subjectId: get('subject'), examDate: get('date'), startTime: get('start'), endTime: get('end'),
          maxMarks: Number(get('max')), passMarks: Number(get('pass')), roomNumber: get('room') || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.ok('Paper added to the date sheet');
          onClose();
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };
  return (
    <Dialog open onClose={onClose} title="Add a paper" description={summary.exam.name} footer={<Footer form="paper-form" busy={add.isPending} onClose={onClose} save="Add paper" />}>
      <form id="paper-form" onSubmit={submit} className="grid grid-cols-2 gap-3.5">
        <SelectField label="Class" required value={cls} onChange={(e) => setChosen(e.target.value)}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <SelectField label="Subject" name="subject" required hint={free.length ? undefined : 'Every subject already has a paper'}>
          {free.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </SelectField>
        <TextField className="col-span-2" label="Day" name="date" type="date" required min={first} max={last} defaultValue={first} />
        <TextField label="Starts" name="start" type="time" required defaultValue="09:00" />
        <TextField label="Ends" name="end" type="time" required defaultValue="12:00" />
        <TextField label="Maximum marks" name="max" type="number" required min={1} max={999} value={max} onChange={(e) => setMax(e.target.value)} />
        <TextField key={max} label="Pass marks" name="pass" type="number" required min={1} max={max || undefined} defaultValue={Math.max(1, Math.round(Number(max) * 0.33))} />
        <TextField className="col-span-2" label="Room (optional)" name="room" maxLength={20} />
      </form>
    </Dialog>
  );
};
