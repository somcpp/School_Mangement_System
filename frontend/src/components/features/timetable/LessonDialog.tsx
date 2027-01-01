/** One lesson: when, where and with whom. An admin can remove it after confirming. */
import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useDeleteTimetableEntry } from '../../../hooks';
import type { TimetableEntry } from '../../../services';
import { errorMessage } from '../../../lib/api';
import { clock } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { IconDot } from '../../show';
import { Button, Dialog, toast } from '../../ui';
import { classOf, dayName, teacherOf } from './days';

export const LessonDialog: React.FC<{ entry: TimetableEntry; canEdit: boolean; onClose: () => void }> = ({ entry, canEdit, onClose }) => {
  const [asking, setAsking] = useState(false);
  const remove = useDeleteTimetableEntry();
  const look = subjectLook(entry.subject?.name);
  const facts = [
    ['Class', classOf(entry)],
    ['Teacher', teacherOf(entry)],
    ['Room', entry.roomNumber || 'Not set'],
    ['Period', String(entry.periodNumber)],
  ];
  const confirm = () =>
    remove.mutate(entry.id, {
      onSuccess: () => {
        toast.ok('The lesson was removed');
        onClose();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });

  return (
    <Dialog
      open
      onClose={onClose}
      title={entry.subject?.name ?? 'Lesson'}
      description={`${dayName(entry.dayOfWeek)}, ${clock(entry.startTime)} to ${clock(entry.endTime)}`}
      footer={
        canEdit &&
        (asking ? (
          <>
            <Button variant="quiet" onClick={() => setAsking(false)}>Keep it</Button>
            <Button variant="danger" busy={remove.isPending} onClick={confirm}>Yes, remove it</Button>
          </>
        ) : (
          <Button variant="plain" onClick={() => setAsking(true)}><Trash2 aria-hidden /> Remove lesson</Button>
        ))
      }
    >
      <div className="flex items-start gap-4">
        <IconDot icon={look.icon} tone={look.tone} square size={52} />
        <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt className="text-xs text-muted">{name}</dt>
              <dd className="text-sm font-semibold text-heading">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {asking && <p role="alert" className="mt-4 rounded-lg bg-risk-soft px-3 py-2 text-sm text-risk">This takes the lesson out of every {dayName(entry.dayOfWeek)} for {classOf(entry)}.</p>}
    </Dialog>
  );
};
