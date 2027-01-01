/**
 * @file MarksEntry.tsx
 * @description Typing marks for one paper. Enter or the down arrow goes to the next student, the
 * grade shows as you type, and nothing counts as saved until the server has it.
 */
import React, { useRef, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { IconDot, Meter } from '../../show';
import { Avatar, Button, Dialog, Empty, ErrorNote, Loading, Panel, Pill, toast } from '../../ui';
import { errorMessage } from '../../../lib/api';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { useMarkSheet, useSubmitMarks } from '../../../hooks';
import type { ExamPaper, MarkSheet } from '../../../services';
import { gradeFor, gradeTone } from './exam-view';

/** What is wrong with a typed mark, if anything. */
export const markProblem = (text: string, max: number) => {
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return 'Use a number';
  return Number(text) > max ? `At most ${max}` : null;
};

export const MarksEntry: React.FC<{ paper: ExamPaper; onClose: () => void }> = ({ paper, onClose }) => {
  const query = useMarkSheet(paper.id);
  const save = useSubmitMarks();
  const list = useRef<HTMLUListElement>(null);
  /** Only what was typed and not saved yet. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [leaving, setLeaving] = useState(false);
  const { tone, icon } = subjectLook(paper.subjectName);

  const sheet: MarkSheet | undefined = query.data;
  const students = sheet?.students ?? [];
  const max = sheet?.maxMarks ?? paper.maxMarks;
  const textOf = (s: MarkSheet['students'][number]) => typed[s.id] ?? (s.marksObtained === null ? '' : String(s.marksObtained));
  const changed = students.filter((s) => {
    const text = typed[s.id]?.trim();
    return text && (markProblem(text, max) || Number(text) !== s.marksObtained);
  });
  const wrong = changed.filter((s) => markProblem(typed[s.id].trim(), max));
  const saved = students.filter((s) => s.marksObtained !== null).length;
  const filled = students.filter((s) => textOf(s).trim() && !markProblem(textOf(s).trim(), max)).length;

  const move = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const step = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const inputs = [...(list.current?.querySelectorAll('input') ?? [])];
    const next = inputs[inputs.indexOf(e.currentTarget) + step];
    next?.focus();
    next?.select();
  };

  const submit = () => {
    const sent = changed.map((s) => ({ studentId: s.id, marksObtained: Number(typed[s.id]) }));
    save.mutate(
      { examSubjectId: paper.id, marks: sent },
      {
        onSuccess: ({ count }) => {
          // Keep anything typed while the save was on its way.
          setTyped((now) =>
            Object.fromEntries(Object.entries(now).filter(([id, text]) => !sent.some((m) => m.studentId === id && m.marksObtained === Number(text)))),
          );
          toast.ok(`${count} ${count === 1 ? 'mark' : 'marks'} saved`);
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Button variant="plain" size="icon" aria-label="Back to all papers" onClick={() => (changed.length ? setLeaving(true) : onClose())}>
          <ArrowLeft aria-hidden />
        </Button>
        <IconDot icon={icon} tone={tone} square size={42} />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold">{paper.className}, {paper.subjectName}</h2>
          <p className="text-xs text-muted">Out of {max}, pass at {sheet?.passMarks ?? paper.passMarks}. Press Enter to go to the next student.</p>
        </div>
        {students.length > 0 && (
          <div className="w-44 max-sm:w-full">
            <p className="mb-1.5 text-xs text-muted"><b className="text-sm text-heading">{filled}</b> of {students.length} entered, {saved} saved</p>
            <Meter label="Marks entered" value={(filled / students.length) * 100} tone={tone} className="w-full" />
          </div>
        )}
      </div>

      {query.isPending ? (
        <Loading rows={8} label="Loading the class list" />
      ) : query.isError ? (
        <ErrorNote error={query.error} what="the class list" onRetry={() => void query.refetch()} />
      ) : !students.length ? (
        <Empty title="No students in this class yet">Students appear here once they are admitted to {paper.className}.</Empty>
      ) : (
        <>
          <ul ref={list} className="gap-x-8 md:columns-2" aria-label={`Marks for ${paper.className}, ${paper.subjectName}`}>
            {students.map((s) => {
              const text = textOf(s).trim();
              const problem = text ? markProblem(text, max) : null;
              const grade = text && !problem ? gradeFor((Number(text) / max) * 100) : null;
              const dirty = changed.includes(s);
              return (
                <li key={s.id} className="flex break-inside-avoid items-center gap-2.5 border-b border-border py-1.5">
                  <span className="w-6 shrink-0 text-right text-xs text-muted">{s.rollNumber ?? ''}</span>
                  <Avatar name={s.name} size={30} className="max-sm:hidden" />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {s.name}
                    {problem && <span id={`${s.id}-p`} className="block text-xs font-semibold text-risk">{problem}</span>}
                  </span>
                  <input
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={`Marks for ${s.name}`}
                    aria-invalid={problem ? true : undefined}
                    aria-describedby={problem ? `${s.id}-p` : undefined}
                    value={textOf(s)}
                    onChange={(e) => setTyped((now) => ({ ...now, [s.id]: e.target.value }))}
                    onKeyDown={move}
                    className={cn(
                      'h-9 w-16 shrink-0 rounded-lg border bg-surface text-center text-sm font-bold text-heading',
                      problem ? 'border-risk' : dirty ? 'border-strong bg-second-soft' : 'border-border-dark'
                    )}
                  />
                  <span className="w-10 shrink-0 text-center">{grade && <Pill tone={gradeTone(grade)}>{grade}</Pill>}</span>
                </li>
              );
            })}
          </ul>
          <div className="sticky bottom-0 -mx-4.5 -mb-4.5 flex items-center justify-between gap-3 rounded-b-3xl bg-surface px-4.5 py-3.5 max-lg:bottom-16">
            <span role="status" className={cn('text-xs', wrong.length ? 'font-semibold text-risk' : 'text-muted')}>
              {wrong.length
                ? `Correct ${wrong.length} ${wrong.length === 1 ? 'mark' : 'marks'} first`
                : changed.length
                  ? `${changed.length} not saved yet`
                  : saved === students.length
                    ? 'Every mark is saved'
                    : 'Nothing new to save'}
            </span>
            <Button onClick={submit} busy={save.isPending} disabled={!changed.length || wrong.length > 0}>
              <Check aria-hidden /> Save {changed.length || ''} {changed.length === 1 ? 'mark' : 'marks'}
            </Button>
          </div>
        </>
      )}

      <Dialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Leave without saving?"
        footer={
          <>
            <Button variant="plain" onClick={() => setLeaving(false)}>Keep typing</Button>
            <Button variant="danger" onClick={onClose}>Leave</Button>
          </>
        }
      >
        <p className="text-sm">{changed.length} {changed.length === 1 ? 'mark has' : 'marks have'} not been saved.</p>
      </Dialog>
    </Panel>
  );
};
