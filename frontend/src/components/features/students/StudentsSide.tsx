/**
 * @file StudentsSide.tsx
 * @description Beside the student list: how many are in each class, and who comes least often.
 */
import React from 'react';
import { cn } from '../../../lib/utils';
import { uploadService } from '../../../services';
import type { StudentsSummary } from '../../../types';
import { Head, Ring, Row, Rows } from '../../show';
import { Avatar, Panel } from '../../ui';

interface SideProps {
  summary: StudentsSummary;
  classId: string;
  onClass: (id: string) => void;
  onOpen: (id: string) => void;
}

export const StudentsSide: React.FC<SideProps> = ({ summary, classId, onClass, onOpen }) => {
  const most = Math.max(1, ...summary.classes.map((c) => c.students));
  return (
    <>
      <Panel>
        <Head title="Lowest attendance" note={`${summary.needed}% is needed`} />
        {summary.lowest.length === 0 ? (
          <p className="text-sm text-muted">Nobody is below {summary.needed}%.</p>
        ) : (
          <Rows>
            {summary.lowest.map((s) => (
              <Row
                key={s.id}
                lead={<Avatar name={s.name} src={uploadService.getFileUrl(s.avatarUrl)} size={38} />}
                title={
                  <button type="button" className="text-left hover:underline" onClick={() => onOpen(s.id)}>
                    {s.name}
                  </button>
                }
                note={s.class && `${s.class}, section ${s.section}`}
                end={<Ring value={s.attendance} tone="risk" size={50} label={`${s.name}, attendance`} />}
              />
            ))}
          </Rows>
        )}
      </Panel>

      <Panel>
        <Head title="By class" note={`Students, and how many are below ${summary.needed}%`} />
        <ul className="grid gap-1">
          {summary.classes.map((c) => {
            const on = c.id === classId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onClass(on ? '' : c.id)}
                  className={cn(
                    'grid w-full grid-cols-[60px_1fr_26px_52px] items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors',
                    on ? 'bg-deep text-on-deep' : 'hover:bg-surface-raised'
                  )}
                >
                  <span className="text-left">{c.name}</span>
                  <span className={cn('h-2.5 rounded-full', on ? 'bg-deep-raised' : 'bg-surface-raised')} aria-hidden>
                    <span
                      className={cn('block h-full rounded-full', on ? 'bg-accent' : 'bg-second')}
                      style={{ width: `${(c.students / most) * 100}%` }}
                    />
                  </span>
                  <b className="text-right">{c.students}</b>
                  <span className={cn('text-right text-xs', on ? 'text-deep-quiet' : c.low ? 'font-semibold text-risk' : 'text-muted')}>
                    {c.low} below
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );
};
