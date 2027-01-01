/**
 * @file ExamPicker.tsx
 * @description The school's exams, each with where it has got to. Down the side on a computer,
 * across the top on a phone.
 */
import React, { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { Button, Panel } from '../../ui';
import { cn } from '../../../lib/utils';
import type { ExamItem } from '../../../services';
import { dateRange, STATUS_WORDS } from './exam-view';

interface Props {
  exams: ExamItem[];
  chosen?: string;
  onChoose: (id: string) => void;
  onAdd?: () => void;
}

export const ExamPicker: React.FC<Props> = ({ exams, chosen, onChoose, onAdd }) => {
  // On a phone the exams are in a row, and the chosen one can be out of sight.
  const on = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    on.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [chosen]);
  return (
  <Panel className="min-w-0 p-3.5">
    <div className="mb-2.5 flex items-center justify-between px-1">
      <h2 className="text-base font-bold">Exams</h2>
      {onAdd && (
        <Button size="sm" variant="second" onClick={onAdd}>
          <Plus aria-hidden /> New
        </Button>
      )}
    </div>
    <div className="flex gap-2 overflow-x-auto lg:grid lg:overflow-visible">
      {exams.map((e) => {
        const active = e.id === chosen;
        return (
          <button
            key={e.id}
            type="button"
            ref={active ? on : undefined}
            aria-pressed={active}
            onClick={() => onChoose(e.id)}
            className={cn(
              'w-46 shrink-0 rounded-2xl px-3.5 py-3 text-left transition-colors lg:w-full',
              active ? 'bg-deep text-on-deep' : 'bg-surface-raised hover:bg-second-soft'
            )}
          >
            <b className={cn('block truncate text-sm', !active && 'text-heading')}>{e.name}</b>
            <span className={cn('block text-xs', active ? 'text-deep-quiet' : 'text-muted')}>{dateRange(e.startDate, e.endDate)}</span>
            <span className={cn('mt-2 flex items-center gap-1.5 text-xs font-semibold', active ? 'text-on-deep' : 'text-primary')}>
              <i
                data-tone={e.status === 'PUBLISHED' ? 'ok' : e.status === 'UPCOMING' ? 'violet' : 'amber'}
                className="size-2 rounded-full bg-tone"
                aria-hidden
              />
              {STATUS_WORDS[e.status]}
            </span>
          </button>
        );
      })}
    </div>
  </Panel>
  );
};
