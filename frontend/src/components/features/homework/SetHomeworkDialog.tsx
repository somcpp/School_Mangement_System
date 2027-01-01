/**
 * @file SetHomeworkDialog.tsx
 * @description Sets homework for one class. It closes only after the server has saved it.
 */
import React, { useState } from 'react';
import { useCreateAssignment, useMyClasses } from '../../../hooks';
import { errorMessage } from '../../../lib/api';
import { todayInIndia } from '../../../lib/utils';
import { Button, Dialog, Empty, ErrorNote, Loading, SelectField, TextAreaField, TextField, toast } from '../../ui';
import { classChoices } from './classChoice';
import { FilePicker, type PickedFile } from './FilePicker';

const tomorrow = () => new Date(Date.parse(todayInIndia()) + 86_400_000).toISOString().slice(0, 10);

const Form: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const classes = useMyClasses();
  const create = useCreateAssignment();
  const [picked, setPicked] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(tomorrow);
  const [maxMarks, setMaxMarks] = useState('20');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [tried, setTried] = useState(false);

  const choices = classChoices(classes.data ?? []);
  const target = choices.find((c) => c.key === picked) ?? choices[0];
  const marks = Number(maxMarks);
  const problems = {
    title: title.trim().length < 2 ? 'Give it a title' : null,
    description: description.trim().length < 5 ? 'Say what to do, in a few words' : null,
    dueDate: !dueDate || dueDate < todayInIndia() ? 'Choose today or later' : null,
    maxMarks: marks > 0 && marks <= 999 ? null : 'Enter marks from 1 to 999',
  };
  const shown = (key: keyof typeof problems) => (tried ? problems[key] : null);

  if (classes.isLoading) return <Loading rows={5} />;
  if (classes.isError) return <ErrorNote error={classes.error} what="your classes" onRetry={() => void classes.refetch()} />;
  if (!target) return <Empty title="You have no classes yet">The school office adds the classes and subjects you teach.</Empty>;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean) || !target.sectionId) return;
    create.mutate(
      {
        classId: target.classId,
        sectionId: target.sectionId,
        subjectId: target.subjectId,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        maxMarks: marks,
        attachmentUrl: file?.url,
      },
      {
        onSuccess: () => {
          toast.ok(`Homework set for ${target.name}`);
          onClose();
        },
      }
    );
  };

  return (
    <form onSubmit={save} noValidate className="grid gap-3.5">
      <SelectField label="For" value={target.key} onChange={(e) => setPicked(e.target.value)}>
        {choices.map((c) => (
          <option key={c.key} value={c.key}>
            {c.name}
          </option>
        ))}
      </SelectField>
      <TextField label="Title" value={title} maxLength={120} error={shown('title')} onChange={(e) => setTitle(e.target.value)} />
      <TextAreaField label="What to do" value={description} error={shown('description')} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Due by the end of" type="date" min={todayInIndia()} value={dueDate} error={shown('dueDate')} onChange={(e) => setDueDate(e.target.value)} />
        <TextField label="Marks" type="number" inputMode="numeric" min={1} max={999} value={maxMarks} error={shown('maxMarks')} onChange={(e) => setMaxMarks(e.target.value)} />
      </div>
      <FilePicker label="Worksheet, if there is one" value={file} onChange={setFile} onBusy={setUploading} />
      {create.isError && (
        <p role="alert" className="text-sm text-risk">
          {errorMessage(create.error)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="plain" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" busy={create.isPending} disabled={uploading}>
          Set homework
        </Button>
      </div>
    </form>
  );
};

export const SetHomeworkDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <Dialog open={open} onClose={onClose} title="Set homework" description="The class sees it as soon as you save.">
    <Form onClose={onClose} />
  </Dialog>
);
