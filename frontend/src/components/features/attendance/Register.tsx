/**
 * @file Register.tsx
 * @description One class on one day. Changes are kept on their own, apart from what the server
 * holds, so searching never drops anyone and nothing looks saved before it is.
 */
import React, { useState } from 'react';
import { CheckCheck, Ellipsis, Search } from 'lucide-react';
import { useAcademicYears, useAttendanceSheet, useSubmitAttendance } from '../../../hooks';
import type { AttendanceSheetResponse, AttendanceStatus } from '../../../types';
import { STATUS, dayText } from '../../../lib/attendance';
import { errorMessage } from '../../../lib/api';
import { cn } from '../../../lib/utils';
import { Avatar, Button, Dialog, Empty, ErrorNote, Loading, Panel, Pill, TextField, toast } from '../../ui';

type Student = AttendanceSheetResponse['students'][number];
type Mark = { status: AttendanceStatus | null; reason: string | null };

const QUICK: { status: AttendanceStatus; letter: string; on: string }[] = [
  { status: 'PRESENT', letter: 'P', on: 'bg-deep text-on-deep' },
  { status: 'ABSENT', letter: 'A', on: 'bg-risk text-on-status' },
  { status: 'LATE', letter: 'L', on: 'bg-tone text-on-tone' },
];

const StudentRow: React.FC<{ student: Student; onMark: (status: AttendanceStatus) => void; onMore: () => void }> = ({ student, onMark, onMore }) => {
  const { status, reason, name } = student;
  const detail = [status && !QUICK.some((q) => q.status === status) && STATUS[status].name, reason].filter(Boolean).join(', ');
  return (
    <li
      data-tone="amber"
      className={cn(
        'flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition-colors duration-200',
        status === 'ABSENT' && 'bg-risk-soft',
        status === 'LATE' && 'bg-tone-soft'
      )}
    >
      <span className="w-5 text-right text-xs text-muted">{student.rollNumber}</span>
      <Avatar name={name} size={30} className="max-sm:hidden" />
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block truncate text-sm font-semibold text-heading">{name}</b>
        {detail && <span className="block truncate text-xs text-muted">{detail}</span>}
      </span>
      <fieldset className="flex gap-1">
        <legend className="sr-only">{name}</legend>
        {QUICK.map((q) => (
          <label
            key={q.status}
            title={STATUS[q.status].name}
            className={cn(
              'grid size-8 cursor-pointer place-items-center rounded-lg text-xs font-bold transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-heading',
              status === q.status ? q.on : 'bg-surface-raised text-muted hover:text-primary'
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={`mark-${student.studentId}`}
              aria-label={`${name}, ${STATUS[q.status].name}`}
              checked={status === q.status}
              onChange={() => onMark(q.status)}
            />
            <span aria-hidden>{q.letter}</span>
          </label>
        ))}
        <button
          type="button"
          aria-label={`More for ${name}`}
          onClick={onMore}
          className="grid h-8 w-6 place-items-center rounded-lg text-muted hover:bg-surface-raised hover:text-primary"
        >
          <Ellipsis className="size-4" aria-hidden />
        </button>
      </fieldset>
    </li>
  );
};

/** Half day, leave and the reason, kept off the list because they are needed less often. */
const MoreDialog: React.FC<{ student: Student; onClose: () => void; onDone: (mark: Mark) => void }> = ({ student, onClose, onDone }) => {
  const [status, setStatus] = useState<AttendanceStatus | null>(student.status);
  const [reason, setReason] = useState(student.reason ?? '');
  return (
    <Dialog
      open
      onClose={onClose}
      title={student.name}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button disabled={!status} onClick={() => onDone({ status, reason: reason.trim() || null })}>Done</Button>
        </>
      }
    >
      <fieldset className="mb-4 grid grid-cols-2 gap-2">
        <legend className="mb-1.5 text-xs text-muted">Attendance</legend>
        {(Object.keys(STATUS) as AttendanceStatus[]).map((s) => (
          <label
            key={s}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-heading',
              status === s ? 'bg-deep text-on-deep' : 'bg-surface-raised'
            )}
          >
            <input type="radio" name="status" className="sr-only" checked={status === s} onChange={() => setStatus(s)} />
            <i data-tone={STATUS[s].tone} className="size-2.5 rounded-full bg-tone" aria-hidden />
            {STATUS[s].name}
          </label>
        ))}
      </fieldset>
      <TextField label="Reason, if you know it" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} hint="Parents can see this." />
    </Dialog>
  );
};

interface RegisterProps {
  section: { id: string; classId: string; className: string; name: string };
  date: string;
  /** Choosing another class, shown beside the title. */
  picker?: React.ReactNode;
  onDirty: (dirty: boolean) => void;
}

/** Give it a new `key` for each class and day. */
export const Register: React.FC<RegisterProps> = ({ section, date, picker, onDirty }) => {
  const sheet = useAttendanceSheet(date, section.classId, section.id);
  const years = useAcademicYears();
  const save = useSubmitAttendance();
  const [changes, setChanges] = useState<Record<string, Mark>>({});
  const [search, setSearch] = useState('');
  const [more, setMore] = useState<Student | null>(null);

  const students = (sheet.data?.students ?? []).map((s) => ({ ...s, ...changes[s.studentId] }));
  const words = search.trim().toLowerCase();
  const shown = students.filter((s) => !words || `${s.rollNumber ?? ''} ${s.name} ${s.admissionNo}`.toLowerCase().includes(words));
  const left = students.filter((s) => !s.status).length;
  const changed = Object.keys(changes).length > 0;
  const count = (status: AttendanceStatus) => students.filter((s) => s.status === status).length;
  const others = count('HALF_DAY') + count('EXCUSED');
  const year = years.data?.find((y) => y.isCurrent);

  const change = (next: Record<string, Mark>) => {
    setChanges((now) => ({ ...now, ...next }));
    onDirty(true);
  };
  const markRest = () =>
    change(Object.fromEntries(students.filter((s) => !s.status).map((s) => [s.studentId, { status: 'PRESENT' as const, reason: null }])));
  const submit = () => {
    if (!year) return toast.error('There is no current school year. An admin can set one in Classes.');
    save.mutate(
      {
        date,
        academicYearId: year.id,
        classId: section.classId,
        sectionId: section.id,
        records: students.flatMap((s) => (s.status ? [{ studentId: s.studentId, status: s.status, reason: s.reason || undefined }] : [])),
      },
      {
        onSuccess: () => {
          setChanges({});
          onDirty(false);
          toast.ok(`${section.className} ${section.name} is saved`);
        },
        onError: (error) => toast.error(errorMessage(error)),
      }
    );
  };

  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-base font-bold">{section.className} {section.name}</h2>
        {sheet.data && students.length > 0 && (
          <Pill tone={changed ? 'accent' : sheet.data.isMarked ? 'ok' : 'risk'}>
            {changed ? 'Not saved yet' : sheet.data.isMarked ? 'Saved' : 'Not taken'}
          </Pill>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex h-9 items-center gap-2 rounded-lg bg-surface-raised px-2.5 text-xs">
            <Search className="size-4 text-muted" aria-hidden />
            <input
              type="search"
              aria-label="Find a student in this class"
              placeholder="Name or roll number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-36 bg-transparent outline-none"
            />
          </label>
          {picker}
        </span>
      </div>

      {sheet.isLoading ? (
        <Loading rows={8} label="Loading the class" />
      ) : sheet.error ? (
        <ErrorNote error={sheet.error} what="this register" onRetry={() => void sheet.refetch()} />
      ) : students.length === 0 ? (
        <Empty title="No students in this class yet">Students appear here once they are admitted to {section.className} {section.name}.</Empty>
      ) : (
        <>
          {shown.length === 0 ? (
            <Empty title="No one matches">Everyone you already marked is still here. Clear the search to see them.</Empty>
          ) : (
            <ul className="grid gap-x-4 gap-y-0.5 lg:grid-cols-2">
              {shown.map((s) => (
                <StudentRow
                  key={s.studentId}
                  student={s}
                  onMore={() => setMore(s)}
                  onMark={(status) => change({ [s.studentId]: { status, reason: status === 'PRESENT' ? null : s.reason } })}
                />
              ))}
            </ul>
          )}
          <div className="on-deep sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-deep px-4 py-2.5 text-sm text-deep-quiet max-md:bottom-20">
            <p role="status">
              <b className="text-on-deep">{count('PRESENT')}</b> present, <b className="text-on-deep">{count('ABSENT')}</b> absent,{' '}
              <b className="text-on-deep">{count('LATE')}</b> late
              {others > 0 && <>, <b className="text-on-deep">{others}</b> half day or on leave</>}
              {left > 0 && <>, <b className="text-on-deep">{left}</b> to mark</>}
            </p>
            <span className="ml-auto flex gap-2">
              {left > 0 && (
                <Button size="sm" variant={changed ? 'deep' : 'accent'} onClick={markRest}>
                  <CheckCheck aria-hidden /> {left === students.length ? 'All present' : 'The rest are present'}
                </Button>
              )}
              <Button size="sm" variant={left ? 'deep' : 'accent'} busy={save.isPending} disabled={left > 0 || !changed || years.isLoading} onClick={submit}>
                Save
              </Button>
            </span>
          </div>
          <p className="sr-only">Register for {dayText(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </>
      )}
      {more && (
        <MoreDialog
          student={more}
          onClose={() => setMore(null)}
          onDone={(mark) => {
            change({ [more.studentId]: mark });
            setMore(null);
          }}
        />
      )}
    </Panel>
  );
};
