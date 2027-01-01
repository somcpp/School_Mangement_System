/**
 * @file MarkingDrawer.tsx
 * @description The work a class handed in, one student open at a time. Saving marks moves on to
 * the next piece without marks.
 */
import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAssignment, useGradeSubmission } from '../../../hooks';
import { errorMessage } from '../../../lib/api';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import type { Assignment, AssignmentSubmission } from '../../../types';
import { Dots, IconDot } from '../../show';
import { Avatar, Button, Drawer, Empty, ErrorNote, Loading, Pill, TextAreaField, TextField, toast } from '../../ui';
import { AttachedFile } from './FilePicker';
import { shortDate } from './homework';

const nameOf = (person?: { firstName: string; lastName: string }) => (person ? `${person.firstName} ${person.lastName}` : 'Student');
const isMarked = (s: AssignmentSubmission) => s.status === 'GRADED';

const MarkForm: React.FC<{ work: AssignmentSubmission; max: number; onSaved: () => void }> = ({ work, max, onSaved }) => {
  const grade = useGradeSubmission();
  const [marks, setMarks] = useState(work.marksObtained == null ? '' : String(Number(work.marksObtained)));
  const [feedback, setFeedback] = useState(work.feedback ?? '');
  const [tried, setTried] = useState(false);
  const value = Number(marks);
  const wrong = marks.trim() === '' || Number.isNaN(value) || value < 0 || value > max ? `Enter marks from 0 to ${max}` : null;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (wrong) return;
    grade.mutate(
      { submissionId: work.id, payload: { marksObtained: value, feedback: feedback.trim() || undefined } },
      {
        onSuccess: () => {
          toast.ok(`Marks saved for ${nameOf(work.student)}`);
          onSaved();
        },
      }
    );
  };

  return (
    <form onSubmit={save} noValidate className="grid gap-3">
      <TextField
        label={`Marks out of ${max}`}
        type="number"
        inputMode="decimal"
        min={0}
        max={max}
        step="any"
        value={marks}
        error={tried ? wrong : null}
        onChange={(e) => setMarks(e.target.value)}
        className="max-w-40"
      />
      <TextAreaField label="Comment for the student" rows={2} maxLength={500} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      {grade.isError && (
        <p role="alert" className="text-sm text-risk">
          {errorMessage(grade.error)}
        </p>
      )}
      <Button type="submit" busy={grade.isPending} className="justify-self-start">
        {isMarked(work) ? 'Save changes' : 'Save and go to the next'}
      </Button>
    </form>
  );
};

const Work: React.FC<{ work: AssignmentSubmission; max: number; open: boolean; onToggle: () => void; onSaved: () => void }> = ({
  work,
  max,
  open,
  onToggle,
  onSaved,
}) => {
  const name = nameOf(work.student);
  return (
    <li className={cn('rounded-2xl', open ? 'bg-surface-raised' : 'hover:bg-surface-raised')}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left">
        <Avatar name={name} size={34} />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-sm text-heading">{name}</b>
          <span className="text-xs text-muted">
            {shortDate(work.submittedAt)}
            {work.status === 'LATE' && ', late'}
          </span>
        </span>
        {isMarked(work) ? (
          <b className="text-heading">
            {Number(work.marksObtained)}/{max}
          </b>
        ) : (
          <Pill tone="accent">To check</Pill>
        )}
        <ChevronDown className={cn('size-4 shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div className="grid gap-3.5 px-3 pb-4">
          <div className="grid justify-items-start gap-2.5 rounded-xl bg-surface px-3.5 py-3">
            <p className="text-sm whitespace-pre-line">{work.content || 'No note from the student.'}</p>
            <AttachedFile url={work.attachmentUrl} name="Open the work" />
          </div>
          <MarkForm key={work.id} work={work} max={max} onSaved={onSaved} />
        </div>
      )}
    </li>
  );
};

const Body: React.FC<{ homework: Assignment }> = ({ homework }) => {
  const all = homework.submissions ?? [];
  const missing = homework.missing ?? [];
  // The order stays as it was when the drawer opened, so a saved piece does not jump away.
  const [order] = useState(() => [...all].sort((a, b) => Number(isMarked(a)) - Number(isMarked(b))).map((s) => s.id));
  const works = [...all].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const [openId, setOpenId] = useState<string | null>(() => works.find((w) => !isMarked(w))?.id ?? null);
  const max = Number(homework.maxMarks);
  const look = subjectLook(homework.subject?.name);

  return (
    <div className="grid gap-5">
      <div className="flex items-start gap-3">
        <IconDot icon={look.icon} tone={look.tone} square size={44} />
        <div className="min-w-0 flex-1">
          <p className="text-sm">{homework.description}</p>
          <p className="mt-1 text-xs text-muted">
            Due {shortDate(homework.dueDate)}, {max} marks
          </p>
        </div>
      </div>
      <AttachedFile url={homework.attachmentUrl} name="Open the worksheet" />

      <section>
        <p className="mb-2 text-sm">
          <b className="text-heading">{all.length}</b> of {all.length + missing.length} handed in, <b className="text-heading">{all.filter(isMarked).length}</b> marked
        </p>
        <Dots done={all.length} total={all.length + missing.length} tone={look.tone} label="Handed in" />
      </section>

      {works.length === 0 ? (
        <Empty title="Nobody has handed this in yet">Their work appears here as it arrives.</Empty>
      ) : (
        <ul className="grid gap-1" aria-label="Work handed in">
          {works.map((work) => (
            <Work
              key={work.id}
              work={work}
              max={max}
              open={work.id === openId}
              onToggle={() => setOpenId(work.id === openId ? null : work.id)}
              onSaved={() => setOpenId(works.find((w) => w.id !== work.id && !isMarked(w))?.id ?? null)}
            />
          ))}
        </ul>
      )}

      {missing.length > 0 && (
        <section>
          <h3 className="mb-2 font-bold">Not handed in</h3>
          <p className="flex flex-wrap gap-1.5">
            {missing.map((s) => (
              <Pill key={s.id} tone="quiet">
                {nameOf(s)}
              </Pill>
            ))}
          </p>
        </section>
      )}
    </div>
  );
};

export const MarkingDrawer: React.FC<{ id?: string; onClose: () => void }> = ({ id, onClose }) => {
  const query = useAssignment(id);
  const homework = query.data;
  return (
    <Drawer
      open={Boolean(id)}
      onClose={onClose}
      title={homework?.title ?? 'Homework'}
      description={homework && `${homework.class?.name ?? ''} ${homework.section?.name ?? ''}, ${homework.subject?.name ?? ''}`}
      className="sm:max-w-lg"
    >
      {query.isLoading && <Loading rows={6} />}
      {query.isError && <ErrorNote error={query.error} what="this homework" onRetry={() => void query.refetch()} />}
      {homework && <Body key={homework.id} homework={homework} />}
    </Drawer>
  );
};
