/**
 * @file MarksGrid.tsx
 * @description Every class and subject at once: the average where marks are in, and a button where
 * they are still to be entered.
 */
import React from 'react';
import { PencilLine } from 'lucide-react';
import { Head, Key } from '../../show';
import { Panel } from '../../ui';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import type { ExamPaper, ExamStatus } from '../../../services';
import { canOpen, daysUntil, marksProgress } from './exam-view';

interface Props {
  papers: ExamPaper[];
  status: ExamStatus;
  isAdmin: boolean;
  onOpen: (paper: ExamPaper) => void;
}

const Cell: React.FC<{ paper: ExamPaper } & Omit<Props, 'papers'>> = ({ paper: p, status, isAdmin, onOpen }) => {
  const { tone } = subjectLook(p.subjectName);
  const open = canOpen(p, status, isAdmin);
  const done = p.students > 0 && p.marksIn >= p.students;
  const started = p.marksIn > 0;
  const Tag = open ? 'button' : 'div';
  return (
    <Tag
      {...(open && { type: 'button' as const, onClick: () => onOpen(p), 'aria-label': `${done ? 'Edit' : 'Enter'} marks for ${p.className} ${p.subjectName}, ${p.marksIn} of ${p.students} in` })}
      data-tone={tone}
      className={cn(
        'flex h-15 w-full flex-col justify-center rounded-xl px-3 text-left',
        started ? 'bg-tone-soft text-tone-ink' : open ? 'bg-deep text-on-deep' : 'bg-surface-raised text-muted',
        open && 'transition duration-200 hover:-translate-y-0.5'
      )}
    >
      {started ? (
        <>
          <b className="text-base leading-tight">{p.average}%</b>
          <span className="text-xs">{done ? 'All in' : `${p.marksIn} of ${p.students} in`}</span>
        </>
      ) : (
        <>
          <b className="flex items-center gap-1.5 text-sm">{open ? <><PencilLine className="size-3.5" aria-hidden />Enter</> : daysUntil(p.examDate) > 0 ? 'Not sat yet' : 'Waiting'}</b>
          <span className={cn('text-xs', open && 'text-deep-quiet')}>{p.students} students</span>
        </>
      )}
    </Tag>
  );
};

export const MarksGrid: React.FC<Props> = ({ papers, ...rest }) => {
  const subjects = [...new Set(papers.map((p) => p.subjectName))].sort();
  const classes = [...new Map(papers.map((p) => [p.classId, p.className]))].sort(([, a], [, b]) =>
    a.localeCompare(b, 'en', { numeric: true }),
  );
  const { marksIn, expected } = marksProgress(papers);
  return (
    <Panel>
      <Head title="Marks by class and subject" note={`${marksIn} of ${expected} marks in`} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-190 table-fixed border-separate border-spacing-1.5 text-left">
          <caption className="sr-only">Marks entered for each class and subject</caption>
          <thead className="text-xs">
            <tr>
              <th scope="col" className="w-18"><span className="sr-only">Class</span></th>
              {subjects.map((name) => {
                const { tone, icon: Icon } = subjectLook(name);
                return (
                  <th key={name} scope="col" data-tone={tone} className="px-1 font-semibold text-tone-ink">
                    <span className="flex items-center gap-1.5"><Icon className="size-3.5" aria-hidden />{name}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {classes.map(([id, name]) => (
              <tr key={id}>
                <th scope="row" className="pr-2 text-sm font-bold whitespace-nowrap text-heading">{name}</th>
                {subjects.map((subject) => {
                  const paper = papers.find((p) => p.classId === id && p.subjectName === subject);
                  return <td key={subject}>{paper && <Cell paper={paper} {...rest} />}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Key className="mt-3" items={[{ name: 'Needs marks', tone: 'deep' }]} />
    </Panel>
  );
};
