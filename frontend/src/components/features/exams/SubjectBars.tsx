/**
 * @file SubjectBars.tsx
 * @description One wide bar for each subject, in the subject's own colour.
 */
import React from 'react';
import { IconDot } from '../../show';
import { subjectLook } from '../../../lib/tones';

export const SubjectBars: React.FC<{
  subjects: { name: string; average: number; marks: number; passed: number }[];
  /** Leaves out how many passed, for a narrow column. */
  brief?: boolean;
}> = ({ subjects, brief = false }) => (
  <ul className="grid gap-2.5">
    {subjects.map((s) => {
      const { tone, icon } = subjectLook(s.name);
      return (
        <li key={s.name} data-tone={tone} className="flex items-center gap-3">
          <IconDot icon={icon} tone={tone} square size={34} />
          <span className="relative h-9 min-w-0 flex-1 overflow-hidden rounded-lg bg-surface-raised">
            <span className="absolute inset-y-0 left-0 rounded-lg bg-tone-soft" style={{ width: `${s.average}%` }} />
            <span className="absolute inset-y-0 left-0 w-1 bg-tone" />
            <span className="relative flex h-full items-center justify-between gap-3 px-3.5 text-sm">
              <b className="truncate font-semibold text-heading">{s.name}</b>
              <span className="shrink-0 text-xs text-muted">
                {!brief && <span className="max-sm:hidden">{s.passed} of {s.marks} passed</span>}
                <b className="ml-3 inline-block w-11 text-right text-sm text-heading">{s.average}%</b>
              </span>
            </span>
          </span>
        </li>
      );
    })}
  </ul>
);
