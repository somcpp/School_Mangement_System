/** Under the week: who teaches each subject, or how many lessons a teacher gives each class. */
import React from 'react';
import { School } from 'lucide-react';
import type { TimetableEntry } from '../../../services';
import { subjectLook, type Tone } from '../../../lib/tones';
import { Head, IconDot } from '../../show';
import { Panel } from '../../ui';
import { classOf, teacherOf } from './days';
import { classTones } from './WeekView';

export const WeekSummary: React.FC<{ entries: TimetableEntry[]; by: 'subject' | 'class' }> = ({ entries, by }) => {
  const tones = classTones(entries);
  const groups = new Map<string, TimetableEntry[]>();
  for (const e of entries) {
    const key = by === 'class' ? classOf(e) : (e.subject?.name ?? 'Lesson');
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const items = [...groups].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
  return (
    <Panel>
      <Head title={by === 'class' ? 'Classes taught' : 'Subjects and teachers'} note={`${entries.length} lessons a week`} />
      <ul className="grid gap-x-5 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(([name, list]) => {
          const look = by === 'class' ? { tone: tones.get(name) as Tone, icon: School } : subjectLook(name);
          const note = [...new Set(list.map((e) => (by === 'class' ? e.subject?.name : teacherOf(e))))].join(', ');
          return (
            <li key={name} className="flex items-center gap-3">
              <IconDot icon={look.icon} tone={look.tone} square size={38} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm text-heading">{name}</b>
                <span className="block truncate text-xs text-muted">{note}</span>
              </span>
              <span className="text-xs text-muted"><b className="text-sm text-heading">{list.length}</b> a week</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
};
