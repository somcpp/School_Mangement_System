/**
 * @file SectionPicker.tsx
 * @description Every class with its sections as buttons, and how many students each one has.
 * Down the side for a whole school, across the top when there are only a few.
 */
import React from 'react';
import { cn } from '../../../lib/utils';
import type { ClassItem } from '../../../types';

export const SectionPicker: React.FC<{ classes: ClassItem[]; selected: string; onPick: (sectionId: string) => void; across: boolean }> = ({
  classes,
  selected,
  onPick,
  across,
}) => (
  <ul className={cn('flex gap-5 overflow-x-auto pb-1', !across && 'xl:grid xl:gap-3.5 xl:overflow-visible xl:pb-0')}>
    {classes.map((c) => (
      <li key={c.id} className={cn('shrink-0', across && 'flex-1')}>
        <p className="mb-1.5 text-xs text-muted">{c.name}</p>
        <div className={cn('flex gap-2', !across && 'xl:grid xl:grid-cols-2')}>
          {c.sections.map((s) => {
            const on = s.id === selected;
            const count = s._count?.enrollments ?? 0;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                aria-label={`${c.name}, section ${s.name}, ${count} students`}
                onClick={() => onPick(s.id)}
                className={cn(
                  'min-w-24 rounded-2xl px-3 py-2.5 text-left whitespace-nowrap transition-colors',
                  across ? 'flex-1' : 'xl:min-w-0',
                  on ? 'bg-deep text-on-deep' : 'bg-surface-raised hover:bg-second-soft'
                )}
              >
                <b className={cn('block text-base', !on && 'text-heading')}>{`${c.name.replace(/^Class /, '')} ${s.name}`}</b>
                <span className={cn('block text-xs', on ? 'text-deep-quiet' : 'text-muted')}>{count} {count === 1 ? 'student' : 'students'}</span>
              </button>
            );
          })}
        </div>
      </li>
    ))}
  </ul>
);
