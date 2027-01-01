/**
 * @file MenuNote.tsx
 * @description The card at the foot of the menu: the one thing waiting for this person, from real
 * data. Nothing waiting, no card. It reads the same cached answers as the home screens.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import type { UserRole } from '../../context/AuthContext';
import { useAdminHome, useMyAssignments, useParentChildren, useParentDashboard, useTeacherHome } from '../../hooks';
import { nowInIndia } from '../../lib/schoolDay';
import { todayInIndia } from '../../lib/utils';

interface Note {
  title: string;
  text: string;
  action: string;
  to: string;
}

const Bell: React.FC = () => (
  <svg viewBox="0 0 120 120" aria-hidden className="mx-auto -mt-11 size-22">
    <circle cx="60" cy="60" r="44" fill="none" stroke="var(--accent)" strokeWidth="7" strokeDasharray="190 90" strokeLinecap="round" transform="rotate(140 60 60)" />
    <g fill="var(--t-second)">
      <circle cx="60" cy="88" r="9" fill="var(--accent)" />
      <path d="M60 22c18 0 25 14 25 31 0 15 4 21 11 27H24c7-6 11-12 11-27 0-17 7-31 25-31z" />
      <circle cx="60" cy="21" r="5" />
    </g>
    <path d="M46 38c-3 5-4 11-4 18" stroke="var(--deep)" strokeWidth="4" fill="none" strokeLinecap="round" />
  </svg>
);

const useNote = (role: UserRole): Note | null => {
  const admin = useAdminHome(role === 'SCHOOL_ADMIN').data;
  const teacher = useTeacherHome(role === 'TEACHER').data;
  const homework = useMyAssignments(role === 'STUDENT').data;
  const child = useParentChildren(role === 'PARENT').data?.[0];
  const family = useParentDashboard<{ fees: { invoices: { balanceAmount: string | number; dueDate: string }[] } }>(child?.id ?? '').data;

  if (role === 'SCHOOL_ADMIN' && admin?.lessons.length) {
    const open = admin.sections.filter((s) => !s.taken && s.students > 0);
    if (!open.length || nowInIndia().time < admin.lessons[0].start) return null;
    return {
      title: `${open.length} ${open.length === 1 ? 'register' : 'registers'} not taken`,
      text: `${open.slice(0, 4).map((s) => `${s.className.replace('Class ', '')} ${s.name}`).join(', ')}${open.length > 4 ? ' and more' : ''}`,
      action: 'See registers',
      to: `/attendance?section=${open[0].id}`,
    };
  }
  if (role === 'TEACHER') {
    const marks = teacher?.marksToEnter[0];
    return marks
      ? { title: 'Marks to enter', text: `${marks.exam}, ${marks.className}`, action: 'Enter marks', to: `/exams?exam=${marks.examId}&tab=marks` }
      : null;
  }
  if (role === 'STUDENT') {
    const today = todayInIndia();
    const next = homework
      ?.filter((h) => !h.submissions?.length && h.dueDate.slice(0, 10) >= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
    if (!next) return null;
    const due = next.dueDate.slice(0, 10) === today ? 'today' : new Date(next.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
    return { title: `${next.subject?.name ?? 'Homework'} due ${due === 'today' ? due : `on ${due}`}`, text: next.title, action: 'Open', to: `/homework?open=${next.id}` };
  }
  if (role === 'PARENT') {
    const due = family?.fees.invoices[0];
    return due
      ? {
          title: 'A fee is due',
          text: `₹${Number(due.balanceAmount).toLocaleString('en-IN')} by ${new Date(due.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}`,
          action: 'See fees',
          to: '/finance',
        }
      : null;
  }
  return null;
};

export const MenuNote: React.FC<{ role: UserRole }> = ({ role }) => {
  const note = useNote(role);
  if (!note) return <div className="mt-auto" />;
  return (
    <div className="mt-auto pt-16">
      <div className="flow-root rounded-3xl bg-deep-raised px-3.5 pb-3.5 text-center text-on-deep">
        <Bell />
        <b className="mt-0.5 block text-sm leading-snug">{note.title}</b>
        <p className="mt-0.5 mb-3 line-clamp-2 text-xs text-deep-quiet">{note.text}</p>
        <Link to={note.to} className="grid h-9 place-items-center rounded-lg bg-accent text-xs font-bold text-on-accent transition hover:brightness-95">
          {note.action}
        </Link>
      </div>
    </div>
  );
};
