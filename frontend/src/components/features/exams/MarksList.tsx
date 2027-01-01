/**
 * @file MarksList.tsx
 * @description The papers of one class and how many of its marks are in. Papers still waiting come first.
 */
import React from 'react';
import { Head, IconDot, Meter } from '../../show';
import { Button, Empty, Panel, Pill } from '../../ui';
import { subjectLook } from '../../../lib/tones';
import type { ExamPaper, ExamStatus } from '../../../services';
import { canOpen, daysUntil, shortDate } from './exam-view';

interface Props {
  papers: ExamPaper[];
  status: ExamStatus;
  isAdmin: boolean;
  onOpen: (paper: ExamPaper) => void;
}

const PaperRow: React.FC<{ paper: ExamPaper } & Omit<Props, 'papers'>> = ({ paper: p, status, isAdmin, onOpen }) => {
  const { tone, icon } = subjectLook(p.subjectName);
  const sat = daysUntil(p.examDate) <= 0;
  const open = canOpen(p, status, isAdmin);
  const done = p.students > 0 && p.marksIn >= p.students;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border py-2.5 last:border-0">
      <IconDot icon={icon} tone={tone} square size={36} />
      <span className="min-w-36 flex-1">
        <b className="block text-sm text-heading">{p.subjectName}</b>
        <span className="block text-xs text-muted">{p.className}, {shortDate(p.examDate)}</span>
      </span>
      <span className="flex w-44 items-center gap-2.5 max-sm:order-last max-sm:w-full">
        <Meter label={`Marks in for ${p.className} ${p.subjectName}`} value={p.students ? (p.marksIn / p.students) * 100 : 0} tone={tone} />
        <span className="w-16 text-right text-xs text-muted">{p.marksIn} of {p.students}</span>
      </span>
      <span className="w-20 text-right text-xs text-muted max-md:hidden">
        {p.average !== null && <><b className="text-sm text-heading">{p.average}%</b> avg</>}
      </span>
      <span className="w-22 text-right">
        {open ? (
          <Button size="sm" variant={done ? 'plain' : 'primary'} onClick={() => onOpen(p)} aria-label={`${done ? 'Edit' : 'Enter'} marks for ${p.className} ${p.subjectName}`}>
            {done ? 'Edit' : 'Enter'}
          </Button>
        ) : done ? (
          <Pill tone="ok">All in</Pill>
        ) : (
          <Pill tone="quiet">{sat ? 'Waiting' : 'Not sat yet'}</Pill>
        )}
      </span>
    </li>
  );
};

export const MarksList: React.FC<Props> = ({ papers, ...rest }) => {
  const waiting = papers.filter((p) => p.marksIn < p.students);
  const done = papers.filter((p) => p.marksIn >= p.students);
  if (!papers.length) return <Panel><Empty title="No papers here yet">Marks can be entered once the date sheet has papers.</Empty></Panel>;
  return (
    <>
      {waiting.length > 0 && (
        <Panel>
          <Head title="Waiting for marks" note={`${waiting.length} of ${papers.length} papers`} />
          <ul>{waiting.map((p) => <PaperRow key={p.id} paper={p} {...rest} />)}</ul>
        </Panel>
      )}
      {done.length > 0 && (
        <Panel>
          <Head title="All marks in" note={`${done.length} of ${papers.length} papers`} />
          <ul>{done.map((p) => <PaperRow key={p.id} paper={p} {...rest} />)}</ul>
        </Panel>
      )}
    </>
  );
};
