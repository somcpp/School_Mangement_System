/**
 * @file HomeworkDrawer.tsx
 * @description One piece of homework for a student or parent: what to do, what was handed in and
 * the marks. A student hands it in here too.
 */
import React, { useState } from 'react';
import { Button, Drawer, Pill } from '../../ui';
import { IconDot, Path, Ring, type PathStep } from '../../show';
import { subjectLook } from '../../../lib/tones';
import { AttachedFile } from './FilePicker';
import { HandInForm } from './HandInForm';
import { dueLabel, isOpenHomework, shortDate, type HomeworkItem } from './homework';

const stagesOf = (item: HomeworkItem): PathStep[] => {
  const open = isOpenHomework(item);
  return [
    { id: 'due', title: open ? 'To do' : 'Done', note: `Due ${shortDate(item.dueDate)}`, state: open ? 'now' : 'past' },
    {
      id: 'sent',
      title: 'Handed in',
      note: item.submittedAt ? `${shortDate(item.submittedAt)}${item.late ? ', late' : ''}` : 'Not yet',
      state: open ? 'next' : 'past',
    },
    { id: 'marked', title: 'Marked', note: item.status === 'GRADED' ? undefined : 'Not yet', state: item.status === 'GRADED' ? 'past' : open ? 'next' : 'now' },
  ];
};

const Body: React.FC<{ item: HomeworkItem; canHandIn: boolean; onClose: () => void }> = ({ item, canHandIn, onClose }) => {
  const [changing, setChanging] = useState(false);
  const look = subjectLook(item.subjectName);
  const open = isOpenHomework(item);
  const percent = item.marksObtained !== undefined && item.maxMarks ? (item.marksObtained / item.maxMarks) * 100 : null;

  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-3">
        <IconDot icon={look.icon} tone={look.tone} square size={44} />
        <span className="min-w-0 flex-1">
          <b className="block text-heading">{item.subjectName}</b>
          <span className="text-xs text-muted">
            {[item.teacherName, `${item.maxMarks} marks`].filter(Boolean).join(', ')}
          </span>
        </span>
        {open && <Pill tone={item.status === 'OVERDUE' ? 'risk' : 'accent'}>{dueLabel(item)}</Pill>}
      </div>

      <Path steps={stagesOf(item)} label="Where this homework is" />

      {percent !== null && (
        <section data-tone={look.tone} className="flex items-center gap-4 rounded-2xl bg-tone-soft px-4 py-3.5 text-tone-ink">
          <Ring value={percent} size={72} tone={look.tone} label="Marks" />
          <span>
            <b className="block text-lg">
              {item.marksObtained} out of {item.maxMarks}
            </b>
            <span className="text-sm">{item.feedback || 'The teacher left no comment.'}</span>
          </span>
        </section>
      )}

      <section>
        <h3 className="mb-1 font-bold">What to do</h3>
        <p className="mb-2.5 text-sm whitespace-pre-line">{item.description}</p>
        <AttachedFile url={item.attachmentUrl} name="Open the worksheet" />
      </section>

      {!open && !changing && (
        <section>
          <h3 className="mb-1 font-bold">{canHandIn ? 'What you sent' : 'What was sent'}</h3>
          {item.submissionNote && <p className="mb-2.5 text-sm whitespace-pre-line">{item.submissionNote}</p>}
          <div className="flex flex-wrap gap-2">
            <AttachedFile url={item.submissionUrl} name="Open the work" />
            {canHandIn && item.status === 'SUBMITTED' && (
              <Button variant="second" onClick={() => setChanging(true)}>
                Change it
              </Button>
            )}
          </div>
        </section>
      )}

      {canHandIn && (open || changing) && (
        <section className="border-t border-border pt-4">
          <h3 className="mb-3 font-bold">{changing ? 'Send it again' : 'Hand it in'}</h3>
          <HandInForm item={item} onDone={onClose} />
        </section>
      )}
    </div>
  );
};

/** Leave `item` out to keep it closed. */
export const HomeworkDrawer: React.FC<{ item?: HomeworkItem; canHandIn: boolean; onClose: () => void }> = ({ item, canHandIn, onClose }) => (
  <Drawer open={Boolean(item)} onClose={onClose} title={item?.title ?? 'Homework'}>
    {item && <Body key={item.id} item={item} canHandIn={canHandIn} onClose={onClose} />}
  </Drawer>
);
