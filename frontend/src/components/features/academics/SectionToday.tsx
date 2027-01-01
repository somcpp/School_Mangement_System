/**
 * @file SectionToday.tsx
 * @description Today's lessons for one section, with the one that is on now.
 */
import React from 'react';
import { useTimetable } from '../../../hooks';
import { flatWeek, slotsOf } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { SCHOOL_DAYS } from '../../../services';
import { DayStack, Head, useNow } from '../../show';
import { ErrorNote, Loading, Panel } from '../../ui';

export const SectionToday: React.FC<{ sectionId: string }> = ({ sectionId }) => {
  const { data, error, refetch } = useTimetable({ sectionId });
  const now = useNow();
  const entries = flatWeek(data);

  // On a day off, the next school day is more use than an empty panel
  const today = SCHOOL_DAYS.findIndex((d) => d === now.day);
  const ahead = [...SCHOOL_DAYS.slice(today + 1), ...SCHOOL_DAYS.slice(0, today + 1)];
  const hasLessons = (day: string) => entries.some((e) => e.dayOfWeek === day);
  const day = today >= 0 && hasLessons(now.day) ? now.day : ahead.find(hasLessons);
  const isToday = day === now.day;
  const slots = day ? slotsOf(entries, day) : [];

  return (
    <Panel>
      <Head
        title={isToday || !day ? 'Today' : `${day[0]}${day.slice(1).toLowerCase()}`}
        note={slots.length ? `${slots.filter((s) => s.kind === 'lesson').length} lessons` : undefined}
      />
      {error ? (
        <ErrorNote error={error} what="the timetable" onRetry={() => void refetch()} />
      ) : !data ? (
        <Loading rows={6} />
      ) : slots.length === 0 ? (
        <p className="text-sm text-muted">No lessons in the timetable yet.</p>
      ) : (
        <DayStack
          slots={slots}
          live={isToday}
          label="Lessons"
          look={(s) => ({ ...subjectLook(s.title), title: s.title, lines: [s.entry?.teacher?.user.name ?? 'No teacher yet'] })}
        />
      )}
    </Panel>
  );
};
