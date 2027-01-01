/**
 * @file SectionTop.tsx
 * @description The chosen section at a glance, with the doors people use most.
 */
import React from 'react';
import { CalendarCheck, Clock, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SectionOverview } from '../../../types';
import { Hero, Ring } from '../../show';

const door = 'inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition hover:brightness-95 [&_svg]:size-4';

export const SectionTop: React.FC<{ section: SectionOverview; isTeacher: boolean }> = ({ section, isTeacher }) => {
  const { attendance, exam, students } = section;
  const facts = [
    `${students.length} students`,
    section.roomNumber && (/^room/i.test(section.roomNumber) ? section.roomNumber : `Room ${section.roomNumber}`),
    `${section.subjects.length} subjects`,
  ];
  return (
    <Hero
      kicker={`${Math.max(0, section.capacity - students.length)} of ${section.capacity} places free`}
      title={`${section.className}, section ${section.name}`}
      actions={
        <>
          <Link to={`/attendance?section=${section.id}`} className={`${door} bg-accent text-on-accent`}>
            <CalendarCheck aria-hidden />
            {isTeacher ? 'Take attendance' : 'Attendance'}
          </Link>
          <Link to={`/timetable?section=${section.id}`} className={`${door} bg-deep-raised text-on-deep`}>
            <Clock aria-hidden />
            Timetable
          </Link>
          <Link to={`/students?section=${section.id}`} className={`${door} bg-deep-raised text-on-deep`}>
            <Users aria-hidden />
            Students
          </Link>
        </>
      }
      aside={
        attendance.rate === null && !exam ? undefined : (
          <div className="flex items-center justify-around gap-5">
            {attendance.rate !== null && (
              <span className="grid justify-items-center gap-1.5 text-xs text-deep-quiet">
                <Ring value={attendance.rate} mark={attendance.needed} size={78} onDeep label="Attendance this year" />
                Attendance
              </span>
            )}
            {exam?.average != null && (
              <span className="grid justify-items-center gap-1.5 text-xs text-deep-quiet">
                <Ring value={exam.average} size={78} onDeep label={`Average in ${exam.name}`} />
                Average marks
              </span>
            )}
          </div>
        )
      }
    >
      {facts.filter(Boolean).join(', ')}
    </Hero>
  );
};
