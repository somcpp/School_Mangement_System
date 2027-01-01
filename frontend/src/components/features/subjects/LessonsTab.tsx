/** Where a subject sits in the week: every period, with this subject's in its own colour. */
import React from 'react';
import { Link } from 'react-router-dom';
import { SCHOOL_DAYS, type TimetableEntry } from '../../../services/timetable.service';
import { bellsOf, clock } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { Head } from '../../show';
import { Empty, Panel } from '../../ui';
import { dayName } from './subject';

interface LessonsTabProps {
  week: TimetableEntry[];
  subject: { id: string; name: string };
  today: string;
}

export const LessonsTab: React.FC<LessonsTabProps> = ({ week, subject, today }) => {
  const look = subjectLook(subject.name);
  const bells = bellsOf(week);
  const days = SCHOOL_DAYS.filter((day) => week.some((e) => e.dayOfWeek === day));
  const count = week.filter((e) => e.subjectId === subject.id).length;
  if (!count) {
    return (
      <Panel>
        <Empty title={`No ${subject.name} lessons on the timetable`}>They appear when the school adds them.</Empty>
      </Panel>
    );
  }
  return (
    <Panel>
      <Head
        title={`${subject.name} in your week`}
        action={
          <Link to="/timetable" className="text-sm font-semibold text-link hover:underline">
            Whole timetable
          </Link>
        }
      />
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <table className="w-full min-w-150 table-fixed border-separate border-spacing-1 text-xs">
          <caption className="sr-only">{subject.name} lessons in the week</caption>
          <thead>
            <tr>
              <th scope="col" className="w-13 font-normal text-muted">
                <span className="sr-only">Time</span>
              </th>
              {days.map((day) => (
                <th key={day} scope="col" className={cn('rounded-lg py-1.5 font-semibold', day === today ? 'bg-deep text-on-deep' : 'text-muted')}>
                  {dayName(day)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bells.map((bell) => (
              <tr key={bell.start}>
                <th scope="row" className="text-left font-normal text-muted">
                  {clock(bell.start)}
                </th>
                {days.map((day) => {
                  const entry = week.find((e) => e.dayOfWeek === day && e.startTime === bell.start);
                  const mine = entry?.subjectId === subject.id;
                  return (
                    <td
                      key={day}
                      data-tone={mine ? look.tone : undefined}
                      className={cn('h-12 rounded-lg px-2 align-middle', mine ? 'bg-tone text-on-tone' : 'bg-surface-raised text-muted')}
                    >
                      {mine ? (
                        <>
                          <b className="block truncate">{subject.name}</b>
                          {entry?.roomNumber && <span className="block truncate">{entry.roomNumber}</span>}
                        </>
                      ) : (
                        <span className="block truncate">{entry?.subject?.name ?? ''}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
};
