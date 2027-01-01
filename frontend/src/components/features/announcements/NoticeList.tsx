/** Notices under each other, each with its date, its text and who it is for. */
import React from 'react';
import { Pencil } from 'lucide-react';
import type { Announcement } from '../../../types';
import { DateBlock } from '../../show';
import { Button, Pill } from '../../ui';
import { PRIORITIES, readersOf } from './words';

interface NoticeListProps {
  notices: Announcement[];
  /** Staff see who each notice went to. Families only get their own. */
  showReaders: boolean;
  onEdit?: (notice: Announcement) => void;
}

export const NoticeList: React.FC<NoticeListProps> = ({ notices, showReaders, onEdit }) => (
  <ul className="divide-y divide-border">
    {notices.map((notice) => {
      const { name, tone, pill } = PRIORITIES[notice.priority];
      return (
        <li key={notice.id} className="flex items-start gap-4 py-4 first:pt-0 last:pb-0">
          <DateBlock date={notice.createdAt} tone={tone} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="text-base font-bold">{notice.title}</h3>
              {pill && <Pill tone={pill}>{name}</Pill>}
            </div>
            <p className="mt-1 max-w-[70ch] text-sm whitespace-pre-line">{notice.content}</p>
            <p className="mt-1.5 text-xs text-muted">
              {notice.author?.name}
              {showReaders && `${notice.author ? ', for ' : 'For '}${readersOf(notice).toLowerCase().replace(/^class/, 'Class')}`}
            </p>
          </div>
          {onEdit && (
            <Button variant="quiet" size="icon" aria-label={`Change ${notice.title}`} onClick={() => onEdit(notice)}>
              <Pencil aria-hidden />
            </Button>
          )}
        </li>
      );
    })}
  </ul>
);
