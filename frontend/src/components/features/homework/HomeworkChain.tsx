/** Homework on a line by the day it is due, nearest first. The first piece stands out. */
import React from 'react';
import { Chain } from '../../show';
import { Button, Pill } from '../../ui';
import { subjectLook } from '../../../lib/tones';
import { dueLabel, isOpenHomework, shortDate, type HomeworkItem } from './homework';

interface HomeworkChainProps {
  items: HomeworkItem[];
  label: string;
  onOpen: (id: string) => void;
  canHandIn?: boolean;
  /** Left out on a subject's own page. */
  subject?: boolean;
  /** Shows the first piece to do on the dark fill. */
  lead?: boolean;
}

const End: React.FC<{ item: HomeworkItem; now: boolean; canHandIn: boolean; onOpen: (id: string) => void }> = ({ item, now, canHandIn, onOpen }) => {
  const open = isOpenHomework(item);
  const button = (
    <Button size="sm" variant={now ? 'accent' : open && canHandIn ? 'second' : 'plain'} aria-label={`${open && canHandIn ? 'Hand in' : 'Open'} ${item.title}`} onClick={() => onOpen(item.id)}>
      {open && canHandIn ? 'Hand in' : 'Open'}
    </Button>
  );
  return (
    <span className="flex items-center gap-2">
      {item.status === 'OVERDUE' && <Pill tone="risk" className="max-sm:hidden">Late</Pill>}
      {item.status === 'SUBMITTED' && <Pill tone="quiet" className="max-sm:hidden">Handed in</Pill>}
      {item.status === 'GRADED' && <b className="text-heading">{item.marksObtained ?? '-'}/{item.maxMarks}</b>}
      {button}
    </span>
  );
};

export const HomeworkChain: React.FC<HomeworkChainProps> = ({ items, label, onOpen, canHandIn = false, subject = true, lead = false }) => {
  const first = lead ? items.find(isOpenHomework)?.id : undefined;
  return (
    <Chain
      label={label}
      steps={items.map((item) => {
        const open = isOpenHomework(item);
        const note = open ? dueLabel(item) : item.status === 'GRADED' ? item.feedback || 'Marked' : 'Waiting for marks';
        return {
          id: item.id,
          when: shortDate(item.dueDate),
          title: item.title,
          note: subject ? `${item.subjectName}, ${note[0].toLowerCase()}${note.slice(1)}` : note,
          state: item.id === first ? 'now' : 'next',
          tone: item.status === 'OVERDUE' ? 'risk' : subjectLook(item.subjectName).tone,
          end: <End item={item} now={item.id === first} canHandIn={canHandIn} onOpen={onOpen} />,
        };
      })}
    />
  );
};
