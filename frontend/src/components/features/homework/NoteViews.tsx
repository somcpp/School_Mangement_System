/**
 * @file NoteViews.tsx
 * @description Study notes as tiles in their subject's colour, and the drawer that opens one.
 */
import React from 'react';
import { FileText, Link2, StickyNote } from 'lucide-react';
import type { StudyNote } from '../../../types';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { IconDot } from '../../show';
import { Drawer } from '../../ui';
import { AttachedFile } from './FilePicker';
import { shortDate } from './homework';

const placeOf = (note: StudyNote) => (note.section ? `${note.class.name} ${note.section.name}` : note.class.name);
const attachmentIcon = (note: StudyNote) => (!note.attachmentUrl ? StickyNote : note.attachmentUrl.startsWith('http') ? Link2 : FileText);

interface NoteTilesProps {
  notes: StudyNote[];
  onOpen: (note: StudyNote) => void;
  /** What the small line says besides the date. */
  by?: 'subject' | 'class' | 'none';
  /** The first lines of the note, all of it, or only the title. */
  preview?: boolean | 'full';
  className?: string;
}

export const NoteTiles: React.FC<NoteTilesProps> = ({ notes, onOpen, by = 'none', preview = true, className }) => (
  <ul className={cn('grid gap-3', className)}>
    {notes.map((note) => {
      const Icon = attachmentIcon(note);
      const about = by === 'subject' ? note.subject.name : by === 'class' ? placeOf(note) : null;
      return (
        <li key={note.id}>
          <button
            type="button"
            data-tone={subjectLook(note.subject.name).tone}
            onClick={() => onOpen(note)}
            className="relative flex h-full w-full flex-col rounded-2xl bg-tone-soft px-4 py-3.5 text-left text-tone-ink transition duration-200 hover:-translate-y-0.5"
          >
            <Icon className="absolute top-3.5 right-3.5 size-4.5 opacity-80" aria-hidden />
            <span className="text-xs">{[about, shortDate(note.createdAt)].filter(Boolean).join(', ')}</span>
            <b className="mt-0.5 pr-6 text-sm">{note.title}</b>
            {preview && <span className={cn('mt-1 whitespace-pre-line', preview === 'full' ? 'line-clamp-12 text-sm' : 'line-clamp-3 text-xs')}>{note.content}</span>}
          </button>
        </li>
      );
    })}
  </ul>
);

export const NoteDrawer: React.FC<{ note?: StudyNote | null; onClose: () => void; footer?: React.ReactNode }> = ({ note, onClose, footer }) => (
  <Drawer open={Boolean(note)} onClose={onClose} title={note?.title ?? 'Note'} footer={footer}>
    {note && (
      <div className="grid gap-4">
        <div className="flex items-center gap-3">
          <IconDot {...subjectLook(note.subject.name)} square size={44} />
          <span>
            <b className="block text-heading">{note.subject.name}</b>
            <span className="text-xs text-muted">
              {note.teacher.user.name}, {placeOf(note)}, {shortDate(note.createdAt)}
            </span>
          </span>
        </div>
        <p className="leading-relaxed whitespace-pre-line">{note.content}</p>
        <div>
          <AttachedFile url={note.attachmentUrl} name={note.attachmentName} />
        </div>
      </div>
    )}
  </Drawer>
);
