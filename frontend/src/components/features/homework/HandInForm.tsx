/**
 * @file HandInForm.tsx
 * @description Hands in homework: a file, a note to the teacher, or both. It says it is handed in
 * only after the server has saved it.
 */
import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { useSubmitAssignment } from '../../../hooks';
import { errorMessage } from '../../../lib/api';
import { Button, TextAreaField, toast } from '../../ui';
import { FilePicker, type PickedFile } from './FilePicker';
import type { HomeworkItem } from './homework';

export const HandInForm: React.FC<{ item: HomeworkItem; onDone: () => void }> = ({ item, onDone }) => {
  const submit = useSubmitAssignment();
  const [note, setNote] = useState(item.submissionNote ?? '');
  const [file, setFile] = useState<PickedFile | null>(item.submissionUrl ? { url: item.submissionUrl, name: 'The file you sent' } : null);
  const [uploading, setUploading] = useState(false);
  const [empty, setEmpty] = useState(false);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const content = note.trim();
    setEmpty(!content && !file);
    if (!content && !file) return;
    submit.mutate(
      { assignmentId: item.id, payload: { content: content || undefined, attachmentUrl: file?.url } },
      {
        onSuccess: () => {
          toast.ok(`${item.title} is handed in`);
          onDone();
        },
      }
    );
  };

  return (
    <form onSubmit={send} noValidate className="grid gap-3.5">
      <FilePicker label="Your work" value={file} onChange={setFile} onBusy={setUploading} />
      <TextAreaField
        label="Note to the teacher"
        value={note}
        maxLength={2000}
        error={empty ? 'Add a file or write a short note first' : null}
        onChange={(e) => setNote(e.target.value)}
      />
      {submit.isError && (
        <p role="alert" className="text-sm text-risk">
          {errorMessage(submit.error)}
        </p>
      )}
      <Button type="submit" busy={submit.isPending} disabled={uploading}>
        <Send aria-hidden /> Hand in
      </Button>
    </form>
  );
};
