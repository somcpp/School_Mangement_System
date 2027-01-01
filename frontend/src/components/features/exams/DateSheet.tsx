/**
 * @file DateSheet.tsx
 * @description The exam days. Every class: a grid of days and classes in subject colours. One
 * class: its papers one after another.
 */
import React from 'react';
import { Plus } from 'lucide-react';
import { Chain, DateBlock, Head, IconDot } from '../../show';
import { Button, Empty, Panel, Pill } from '../../ui';
import { subjectLook } from '../../../lib/tones';
import type { ExamPaper } from '../../../services';
import { dayOf, daysUntil, inDays, longDate, roomText, times, weekday } from './exam-view';

interface Props {
  papers: ExamPaper[];
  /** Empty for every class. */
  classId: string;
  onAdd?: () => void;
}

const Grid: React.FC<{ papers: ExamPaper[] }> = ({ papers }) => {
  const days = [...new Set(papers.map((p) => dayOf(p.examDate)))].sort();
  const classes = [...new Map(papers.map((p) => [p.classId, p.className]))].sort(([, a], [, b]) =>
    a.localeCompare(b, 'en', { numeric: true }),
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-180 table-fixed border-separate border-spacing-1.5 text-left">
        <caption className="sr-only">Papers for every class, day by day</caption>
        <thead className="text-xs text-muted">
          <tr>
            <th scope="col" className="w-22 font-semibold">Day</th>
            {classes.map(([id, name]) => <th key={id} scope="col" className="px-1 font-semibold">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day}>
              <th scope="row" className="font-normal">
                <span className="flex items-center gap-1.5">
                  <DateBlock date={day} tone={daysUntil(day) < 0 ? 'second' : 'deep'} />
                  <span className="text-xs text-muted">{weekday(day)}</span>
                </span>
              </th>
              {classes.map(([id]) => {
                const here = papers.filter((p) => p.classId === id && dayOf(p.examDate) === day);
                return (
                  <td key={id} className="h-15 align-top">
                    {here.length === 0 && <span className="grid h-full place-items-center rounded-xl bg-surface-raised text-xs text-muted">No paper</span>}
                    {here.map((p) => {
                      const { tone, icon: Icon } = subjectLook(p.subjectName);
                      return (
                        <span key={p.id} data-tone={tone} className="block h-full rounded-xl bg-tone-soft px-2.5 py-2 text-tone-ink">
                          <b className="flex items-center gap-1.5 text-sm leading-tight"><Icon className="size-3.5 shrink-0" aria-hidden />{p.subjectName}</b>
                          <span className="block text-xs">{times(p)}</span>
                        </span>
                      );
                    })}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const DateSheet: React.FC<Props> = ({ papers, classId, onAdd }) => {
  const shown = classId ? papers.filter((p) => p.classId === classId) : papers;
  const add = onAdd && (
    <Button size="sm" variant="second" onClick={onAdd}><Plus aria-hidden /> Add a paper</Button>
  );
  if (!shown.length) {
    return (
      <Panel>
        <Empty title={classId ? 'No papers for this class yet' : 'No papers yet'} action={add}>
          {onAdd ? 'Add each paper with its day, time and marks.' : 'The school office adds papers to the date sheet.'}
        </Empty>
      </Panel>
    );
  }
  const next = shown.find((p) => daysUntil(p.examDate) >= 0);
  return (
    <Panel>
      <Head title={classId ? `${shown[0].className} date sheet` : 'Date sheet'} action={add} />
      {classId ? (
        <Chain
          label={`Papers for ${shown[0].className}`}
          steps={shown.map((p) => {
            const { tone, icon } = subjectLook(p.subjectName);
            return {
              id: p.id,
              tone,
              state: p === next ? 'now' : daysUntil(p.examDate) < 0 ? 'past' : 'next',
              title: (
                <span className="flex items-center gap-3">
                  <IconDot icon={icon} tone={tone} square size={36} />
                  <span>
                    {p.subjectName}
                    <span className={`block text-xs font-normal ${p === next ? 'text-deep-quiet' : 'text-muted'}`}>
                      {longDate(p.examDate)}, {times(p)}{roomText(p.roomNumber)}
                    </span>
                  </span>
                </span>
              ),
              end: (
                <span className="flex items-center gap-3 text-xs">
                  <span className="max-sm:hidden">{p.maxMarks} marks</span>
                  <Pill tone={p === next ? 'accent' : 'quiet'}>{inDays(p.examDate)}</Pill>
                </span>
              ),
            };
          })}
        />
      ) : (
        <Grid papers={shown} />
      )}
    </Panel>
  );
};
