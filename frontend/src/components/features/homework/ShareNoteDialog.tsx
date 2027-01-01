/**
 * @file ShareNoteDialog.tsx
 * @description Shares a study note with a class: a title, a short text, and a file or a link.
 */
import React, { useState } from 'react';
import { useMyClasses, useShareNote } from '../../../hooks';
import { errorMessage } from '../../../lib/api';
import { Button, Dialog, Empty, ErrorNote, Loading, SelectField, TextAreaField, TextField, toast } from '../../ui';
import { classChoices } from './classChoice';
import { FilePicker, type PickedFile } from './FilePicker';

const isLink = (value: string) => /^https?:\/\/\S+\.\S+/i.test(value);

const Form: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const classes = useMyClasses();
  const share = useShareNote();
  const [picked, setPicked] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [tried, setTried] = useState(false);

  const choices = classChoices(classes.data ?? [], true);
  const target = choices.find((c) => c.key === picked) ?? choices[0];
  const problems = {
    title: title.trim().length < 2 ? 'Give it a title' : null,
    content: content.trim().length < 2 ? 'Write a few words' : null,
    link: !file && link.trim() && !isLink(link.trim()) ? 'Start the link with https://' : null,
  };

  if (classes.isLoading) return <Loading rows={5} />;
  if (classes.isError) return <ErrorNote error={classes.error} what="your classes" onRetry={() => void classes.refetch()} />;
  if (!target) return <Empty title="You have no classes yet">The school office adds the classes and subjects you teach.</Empty>;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    const url = file?.url ?? (link.trim() || undefined);
    share.mutate(
      {
        classId: target.classId,
        sectionId: target.sectionId,
        subjectId: target.subjectId,
        title: title.trim(),
        content: content.trim(),
        attachmentUrl: url,
        attachmentName: file?.name ?? (url && new URL(url).hostname),
      },
      {
        onSuccess: () => {
          toast.ok(`Note shared with ${target.name}`);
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
      <TextField label="Title" value={title} maxLength={120} error={tried ? problems.title : null} onChange={(e) => setTitle(e.target.value)} />
      <TextAreaField label="Note" rows={6} maxLength={5000} value={content} error={tried ? problems.content : null} onChange={(e) => setContent(e.target.value)} />
      <FilePicker label="File, if there is one" value={file} onChange={setFile} onBusy={setUploading} />
      {!file && (
        <TextField
          label="Or a link"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={link}
          error={tried ? problems.link : null}
          onChange={(e) => setLink(e.target.value)}
        />
      )}
      {share.isError && (
        <p role="alert" className="text-sm text-risk">
          {errorMessage(share.error)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="plain" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" busy={share.isPending} disabled={uploading}>
          Share note
        </Button>
      </div>
    </form>
  );
};

export const ShareNoteDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <Dialog open={open} onClose={onClose} title="Share a note" description="Students of the class and their parents can read it.">
    <Form onClose={onClose} />
  </Dialog>
);
