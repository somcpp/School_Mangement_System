/**
 * @file StudentDrawer.tsx
 * @description Everything about one student without leaving the list. Fees show only when the server sends them.
 */
import React from 'react';
import { Mail, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudentDetail } from '../../../hooks';
import { subjectLook, type Tone } from '../../../lib/tones';
import { uploadService } from '../../../services';
import type { AttendanceStatusName, StudentDetail } from '../../../types';
import { Head, Key, MeterRow, Ring } from '../../show';
import { Avatar, Drawer, ErrorNote, Loading, Pill } from '../../ui';
import { longDate, rupees, shortDate } from './format';

const DAY: Record<AttendanceStatusName, { name: string; tone: Tone }> = {
  PRESENT: { name: 'Present', tone: 'ok' },
  LATE: { name: 'Late', tone: 'amber' },
  HALF_DAY: { name: 'Half day', tone: 'sky' },
  ABSENT: { name: 'Absent', tone: 'risk' },
  EXCUSED: { name: 'Excused', tone: 'second' },
};

const Top: React.FC<StudentDetail> = ({ student, stats }) => {
  const place = student.activeEnrollment;
  return (
    <div className="on-deep rounded-3xl bg-deep p-4.5 text-on-deep">
      <div className="flex items-center gap-3.5">
        <Avatar name={student.fullName} src={uploadService.getFileUrl(student.avatarUrl)} size={60} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-tight font-bold">{student.fullName}</h3>
          <p className="mt-0.5 text-sm text-deep-quiet">
            {place ? `${place.class.name}, section ${place.section.name}` : 'Not in a class'}
            {place?.rollNumber && `, roll ${place.rollNumber}`}
          </p>
          {student.status !== 'ACTIVE' && <Pill tone="accent" className="mt-1.5">{student.status === 'SUSPENDED' ? 'Suspended' : 'Inactive'}</Pill>}
        </div>
        {stats.attendancePercentage !== null && (
          <Ring value={stats.attendancePercentage} mark={75} size={84} onDeep label="Attendance" tone={stats.attendancePercentage < 75 ? 'risk' : undefined} />
        )}
      </div>
    </div>
  );
};

const Days: React.FC<StudentDetail> = ({ student, stats }) => {
  const days = [...student.recentAttendance].reverse();
  if (!days.length) return <p className="text-sm text-muted">No attendance this year yet.</p>;
  const counted = stats.attendanceCounts.map((c) => `${DAY[c.status].name} ${c.count}`).join(', ');
  return (
    <>
      <ol className="flex flex-wrap gap-1" aria-label={`Last ${days.length} school days`}>
        {days.map((d) => (
          <li
            key={d.id}
            title={`${shortDate(d.attendance.date)}: ${DAY[d.status].name}`}
            data-tone={DAY[d.status].tone}
            className="size-4.5 rounded-[5px] bg-tone"
          >
            <span className="sr-only">{`${shortDate(d.attendance.date)}: ${DAY[d.status].name}`}</span>
          </li>
        ))}
      </ol>
      <Key
        className="mt-2.5"
        items={[
          { name: 'Present', tone: 'ok' },
          { name: 'Late', tone: 'amber' },
          { name: 'Half day', tone: 'sky' },
          { name: 'Absent', tone: 'risk' },
          ...(days.some((d) => d.status === 'EXCUSED') ? [{ name: 'Excused', tone: 'second' as const }] : []),
        ]}
      />
      <p className="mt-2 text-xs text-muted">This year: {counted}</p>
    </>
  );
};

/** Marks from the latest exam only, so every bar is from the same test. */
const Marks: React.FC<StudentDetail> = ({ student }) => {
  const exam = student.recentResults[0]?.examSubject.exam;
  const marks = student.recentResults.filter((r) => r.examSubject.exam.id === exam?.id);
  return (
    <section>
      <Head title="Latest marks" note={exam?.name} />
      {!exam ? (
        <p className="text-sm text-muted">No marks yet.</p>
      ) : (
        <div className="grid gap-3.5">
          {marks.map(({ id, marksObtained, grade, examSubject }) => (
            <MeterRow
              key={id}
              label={examSubject.subject.name}
              tone={subjectLook(examSubject.subject.name).tone}
              value={(Number(marksObtained) / Number(examSubject.maxMarks)) * 100}
              end={`${Number(marksObtained)} of ${Number(examSubject.maxMarks)}${grade ? `, ${grade}` : ''}`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

const Fees: React.FC<StudentDetail> = ({ stats: { totalFees, paidFees, pendingFees } }) => {
  if (totalFees === null || paidFees === null || pendingFees === null) return null;
  return (
    <section className="rounded-2xl bg-surface-raised p-4">
      <Head
        title="Fees"
        action={
          <Link to="/finance" className="text-xs font-bold text-link hover:underline">
            Open fees
          </Link>
        }
      />
      {totalFees === 0 ? (
        <p className="text-sm text-muted">No fee bills yet.</p>
      ) : (
        <MeterRow
          label={pendingFees > 0 ? `${rupees(pendingFees)} still to pay` : 'All paid'}
          value={(paidFees / totalFees) * 100}
          tone="ok"
          end={`${rupees(paidFees)} of ${rupees(totalFees)}`}
        />
      )}
    </section>
  );
};

const ways = 'grid size-9 place-items-center rounded-lg bg-second text-on-second hover:brightness-95';

const Contact: React.FC<StudentDetail> = ({ student }) => {
  const { parent } = student;
  const facts: [string, string | null][] = [
    ['Admission number', student.admissionNo],
    ['Date of birth', longDate(student.dateOfBirth)],
    ['Blood group', student.bloodGroup],
    ['Emergency contact', student.emergencyContact],
    ['Address', student.address],
  ];
  return (
    <section>
      <Head title="Family and details" />
      {parent ? (
        <div className="mb-3 flex items-center gap-3">
          <Avatar name={parent.user.name} size={40} />
          <span className="min-w-0 flex-1">
            <b className="block text-sm text-heading">{parent.user.name}</b>
            <span className="block text-xs text-muted">{`${parent.relationship[0]}${parent.relationship.slice(1).toLowerCase()}, ${parent.phone}`}</span>
          </span>
          <a href={`tel:${parent.phone}`} aria-label={`Call ${parent.user.name}`} className={ways}>
            <Phone className="size-4" aria-hidden />
          </a>
          <a href={`mailto:${parent.user.email}`} aria-label={`Email ${parent.user.name}`} className={ways}>
            <Mail className="size-4" aria-hidden />
          </a>
        </div>
      ) : (
        <p className="mb-3 text-sm text-muted">No parent account is linked.</p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
        {facts
          .filter(([, value]) => value)
          .map(([name, value]) => (
            <React.Fragment key={name}>
              <dt className="text-muted">{name}</dt>
              <dd className="text-right">{value}</dd>
            </React.Fragment>
          ))}
      </dl>
    </section>
  );
};

export const StudentDrawer: React.FC<{ id: string | null; onClose: () => void }> = ({ id, onClose }) => {
  const { data, error, refetch } = useStudentDetail(id ?? '');
  return (
    <Drawer open={Boolean(id)} onClose={onClose} title="Student">
      {error ? (
        <ErrorNote error={error} what="this student" onRetry={() => void refetch()} />
      ) : !data ? (
        <Loading rows={7} />
      ) : (
        <div className="grid gap-5">
          <Top {...data} />
          <Marks {...data} />
          <section>
            <Head title={`Last ${data.student.recentAttendance.length || ''} school days`} />
            <Days {...data} />
          </section>
          <Fees {...data} />
          <Contact {...data} />
        </div>
      )}
    </Drawer>
  );
};
