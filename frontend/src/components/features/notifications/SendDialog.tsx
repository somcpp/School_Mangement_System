/** The school office sends a short message to everyone, or to one group. */
import React, { useState } from 'react';
import { useNotifications } from '../../../context/NotificationContext';
import type { NotificationType } from '../../../types';
import { Button, Dialog, SelectField, TextAreaField, TextField, toast } from '../../ui';

type Audience = 'ALL' | 'TEACHERS' | 'STUDENTS' | 'PARENTS';

export const SendDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { dispatchNotification } = useNotifications();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<Audience>('ALL');
  const [type, setType] = useState<NotificationType>('INFO');
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const count = await dispatchNotification({ title: title.trim(), message: message.trim(), type, targetAudience: audience, link: null });
      toast.ok(`Sent to ${count} ${count === 1 ? 'person' : 'people'}`);
      onClose();
    } catch (error) {
      toast.error(error);
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Send a message"
      description="A short line in the bell. For something longer, write a notice."
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="send" busy={busy}>
            Send
          </Button>
        </>
      }
    >
      <form id="send" onSubmit={send} className="grid gap-3.5">
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="To" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
            <option value="ALL">Everyone</option>
            <option value="TEACHERS">Teachers</option>
            <option value="STUDENTS">Students</option>
            <option value="PARENTS">Parents</option>
          </SelectField>
          <SelectField label="About" value={type} onChange={(e) => setType(e.target.value as NotificationType)}>
            <option value="INFO">Something else</option>
            <option value="ACADEMIC">Lessons and exams</option>
            <option value="ATTENDANCE">Attendance</option>
            <option value="FEE">Fees</option>
            <option value="ALERT">Urgent</option>
          </SelectField>
        </div>
        <TextField label="Title" required minLength={2} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextAreaField label="Message" required minLength={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
      </form>
    </Dialog>
  );
};
