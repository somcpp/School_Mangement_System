/**
 * @file SectionSubjects.tsx
 * @description What the section studies, who teaches it, and the latest average in each subject.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { subjectLook } from '../../../lib/tones';
import type { SectionOverview } from '../../../types';
import { Head, IconDot, Meter } from '../../show';
import { Empty, Panel, Pill } from '../../ui';

interface SubjectsProps {
  section: SectionOverview;
  /** Subjects the signed-in teacher takes here. */
  mine: string[];
  /** Admins can open a teacher's page. */
  canOpenTeachers: boolean;
}

export const SectionSubjects: React.FC<SubjectsProps> = ({ section, mine, canOpenTeachers }) => (
  <Panel>
    <Head title="Subjects and teachers" note={section.exam && `${section.exam.name}, average`} />
    {section.subjects.length === 0 ? (
      <Empty title="No subjects yet">Subjects appear once lessons are added to the timetable.</Empty>
    ) : (
      <ul className="divide-y divide-border">
        {section.subjects.map((s) => {
          const look = subjectLook(s.name);
          return (
            <li key={s.id} className="grid grid-cols-[38px_minmax(0,1fr)_84px] items-center gap-3 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[38px_minmax(0,1fr)_132px]">
              <IconDot icon={look.icon} tone={look.tone} size={38} square />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2">
                  <b className="text-sm text-heading">{s.name}</b>
                  {mine.includes(s.id) && <Pill tone="accent">Yours</Pill>}
                </span>
                <span className="block truncate text-xs text-muted">
                  {!s.teacher ? (
                    <b className="text-risk">No teacher yet</b>
                  ) : canOpenTeachers ? (
                    <Link to={`/teachers/${s.teacher.id}`} className="hover:underline">
                      {s.teacher.name}
                    </Link>
                  ) : (
                    s.teacher.name
                  )}
                  {`, ${s.lessons} a week`}
                </span>
              </span>
              {s.average === null ? (
                <span className="text-right text-xs text-muted">No marks yet</span>
              ) : (
                <span className="flex items-center gap-2.5">
                  <Meter label={`${s.name} average`} value={s.average} tone={look.tone} />
                  <b className="w-9 text-right text-sm text-heading">{Math.round(s.average)}%</b>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    )}
  </Panel>
);
