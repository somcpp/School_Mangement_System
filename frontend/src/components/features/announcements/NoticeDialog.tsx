/** Write a new notice, or change or delete one that is already up. */
import React, { useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useCreateAnnouncement, useDeleteAnnouncement, useMyClasses, useUpdateAnnouncement } from '../../../hooks';
import type { Announcement, AnnouncementPriority, AudienceType } from '../../../types';
import { Button, Dialog, SelectField, TextAreaField, TextField, toast } from '../../ui';
import { AUDIENCES, PRIORITIES, readersOf } from './words';

export const NoticeDialog: React.FC<{ notice?: Announcement; onClose: () => void }> = ({ notice, onClose }) => {
  const isTeacher = useAuth().user?.role === 'TEACHER';
  // A teacher gets the classes they take, the school office gets them all
  const classes = useMyClasses();
  const create = useCreateAnnouncement();
  const update = useUpdateAnnouncement();
  const remove = useDeleteAnnouncement();
  const [title, setTitle] = useState(notice?.title ?? '');
  const [content, setContent] = useState(notice?.content ?? '');
  const [priority, setPriority] = useState<AnnouncementPriority>(notice?.priority ?? 'NORMAL');
  const [audience, setAudience] = useState<AudienceType>(isTeacher ? 'CLASS' : 'ALL');
  const [classId, setClassId] = useState('');
  const [asking, setAsking] = useState(false);

  const done = (text: string) => ({
    onSuccess: () => {
      toast.ok(text);
      onClose();
    },
    onError: (error: Error) => toast.error(error),
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { title: title.trim(), content: content.trim(), priority };
    if (notice) update.mutate({ id: notice.id, data }, done('Notice changed'));
    else create.mutate({ ...data, targetAudience: audience, targetClassId: audience === 'CLASS' ? classId : undefined }, done('Notice sent'));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={notice ? 'Change the notice' : 'Write a notice'}
      description={notice ? `For ${readersOf(notice).toLowerCase()}` : undefined}
      footer={
        asking ? (
          <>
            <p className="mr-auto self-center text-sm">Delete it for everyone?</p>
            <Button variant="quiet" onClick={() => setAsking(false)}>
              Keep it
            </Button>
            <Button variant="danger" busy={remove.isPending} onClick={() => remove.mutate(notice!.id, done('Notice deleted'))}>
              Delete
            </Button>
          </>
        ) : (
          <>
            {notice && (
              <Button variant="quiet" className="mr-auto text-risk" onClick={() => setAsking(true)}>
                Delete
              </Button>
            )}
            <Button variant="quiet" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form="notice" busy={create.isPending || update.isPending}>
              {notice ? 'Save' : 'Send'}
            </Button>
          </>
        )
      }
    >
      <form id="notice" onSubmit={save} className="grid gap-3.5">
        {!notice && (
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Who is it for?" value={audience} onChange={(e) => setAudience(e.target.value as AudienceType)} className={audience === 'CLASS' ? '' : 'col-span-2'}>
              {(Object.keys(AUDIENCES) as AudienceType[]).map((a) => (
                <option key={a} value={a}>
                  {AUDIENCES[a]}
                </option>
              ))}
            </SelectField>
            {audience === 'CLASS' && (
              <SelectField label="Class" required value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">Choose</option>
                {classes.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        )}
        <TextField label="Title" required minLength={2} value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextAreaField label="Notice" required minLength={5} rows={6} value={content} onChange={(e) => setContent(e.target.value)} />
        <SelectField
          label="How important is it?"
          hint="Urgent and important notices stay at the top for two weeks."
          value={priority}
          onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
        >
          {(Object.keys(PRIORITIES) as AnnouncementPriority[]).map((p) => (
            <option key={p} value={p}>
              {PRIORITIES[p].name}
            </option>
          ))}
        </SelectField>
      </form>
    </Dialog>
  );
};
