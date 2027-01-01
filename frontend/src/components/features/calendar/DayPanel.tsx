/** Everything on the chosen day: exam papers with their times, notices in full, and what is due. */
import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useExamDetails, useSelectedChild } from '../../../hooks';
import { fromToday, weekdayDate } from '../../../lib/dates';
import { clock } from '../../../lib/schoolDay';
import { EVENT_LOOK } from '../../../lib/tones';
import { IconDot } from '../../show';
import { Loading } from '../../ui';
import type { SchoolEvent } from './events';

const OPEN = { exam: 'Open the exam', notice: 'All notices', homework: 'Open homework', fee: 'Open fees' };

const Papers: React.FC<{ examId: string; date: string }> = ({ examId, date }) => {
  const exam = useExamDetails(examId);
  const user = useAuth().user;
  const { children, selectedChildId } = useSelectedChild(user?.role === 'PARENT');
  const myClass =
    user?.studentProfile?.enrollments?.[0]?.classId ?? children.find((c) => c.id === selectedChildId)?.enrollment?.class.id;
  if (exam.isLoading) return <Loading rows={2} label="Loading the papers" />;
  const papers = (exam.data?.subjects ?? [])
    .filter((p) => p.examDate.slice(0, 10) === date && (!myClass || p.classId === myClass))
    .sort((a, b) => (a.class?.name ?? '').localeCompare(b.class?.name ?? '', 'en', { numeric: true }));
  if (papers.length === 0) return <p className="text-xs text-deep-quiet">{exam.isError ? 'Could not load the papers.' : 'No paper on this day.'}</p>;
  return (
    <ul className="divide-y divide-deep-line text-xs">
      {papers.map((p) => (
        <li key={p.id} className="flex justify-between gap-3 py-1.5">
          <span>
            <b className="text-on-deep">{p.subject?.name}</b>
            {!myClass && <span className="text-deep-quiet">, {p.class?.name}</span>}
          </span>
          <span className="whitespace-nowrap text-deep-quiet">
            {clock(p.startTime)} to {clock(p.endTime)}
          </span>
        </li>
      ))}
    </ul>
  );
};

export const DayPanel: React.FC<{ date: string; events: SchoolEvent[] }> = ({ date, events }) => (
  <section aria-live="polite" className="on-deep rounded-3xl bg-deep p-4.5 text-on-deep">
    <p className="text-sm text-deep-quiet first-letter:uppercase">{fromToday(date)}</p>
    <h2 className="text-lg font-bold">{weekdayDate(date)}</h2>
    {events.length === 0 && <p className="mt-3 text-sm text-deep-quiet">Nothing is on this day.</p>}
    <ul className="mt-3 grid gap-3">
      {events.map((e) => {
        const { icon, tone } = EVENT_LOOK[e.kind];
        return (
          <li key={e.id} className="rounded-2xl bg-deep-raised p-3.5">
            <div className="mb-2 flex items-center gap-2.5">
              <IconDot icon={icon} tone={tone} size={32} />
              <h3 className="min-w-0 text-sm font-bold">{e.title}</h3>
            </div>
            {e.kind === 'exam' ? <Papers examId={e.id} date={date} /> : <p className="text-xs whitespace-pre-line text-deep-quiet">{e.notice?.content ?? e.note}</p>}
            <Link
              to={e.link ?? (e.kind === 'exam' ? `/exams?exam=${e.id}` : '/announcements')}
              className="mt-2.5 inline-block rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-on-accent transition hover:brightness-95"
            >
              {OPEN[e.kind]}
            </Link>
          </li>
        );
      })}
    </ul>
  </section>
);
