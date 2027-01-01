/**
 * @file StudentTable.tsx
 * @description One page of students. Attendance has a mark where the needed 75% is.
 */
import React from 'react';
import type { Student } from '../../../types';
import { Meter } from '../../show';
import { Avatar, Table, type Column } from '../../ui';
import { rupees } from './format';

/** "Class 10" and "Section A" become "10 A", which is how people say it. */
const classOf = (s: Student) => (s.section === '—' ? s.class : `${s.class.replace(/^Class /, '')} ${s.section.replace(/^Section /, '')}`);

export const StudentTable: React.FC<{ rows: Student[]; needed: number; onOpen: (id: string) => void; fees: boolean }> = ({
  rows,
  needed,
  onOpen,
  fees,
}) => {
  const columns: Column<Student>[] = [
    {
      key: 'name',
      header: 'Student',
      cell: (s) => (
        <span className="flex items-center gap-2.5">
          <Avatar name={s.name} src={s.avatarUrl} size={34} />
          <span>
            <b className="block font-semibold text-heading">{s.name}</b>
            <span className="block text-xs text-muted">{s.admissionNo}</span>
          </span>
        </span>
      ),
    },
    { key: 'class', header: 'Class', cell: classOf },
    { key: 'roll', header: 'Roll', wideOnly: true, cell: (s) => s.rollNo || '—' },
    {
      key: 'attendance',
      header: 'Attendance',
      cell: (s) =>
        s.attendancePercentage === undefined ? (
          <span className="text-xs text-muted">None yet</span>
        ) : (
          <span className="flex w-20 items-center gap-2.5 sm:w-36">
            <Meter
              label="Attendance"
              value={s.attendancePercentage}
              mark={needed}
              tone={s.attendancePercentage < needed ? 'risk' : undefined}
              className="max-sm:hidden"
            />
            <b className={s.attendancePercentage < needed ? 'text-risk' : 'text-heading'}>{Math.round(s.attendancePercentage)}%</b>
          </span>
        ),
    },
    {
      key: 'parent',
      header: 'Parent',
      wideOnly: true,
      cell: (s) =>
        s.parentName ? (
          <span>
            <span className="block">{s.parentName}</span>
            <span className="block text-xs text-muted">{s.parentPhone}</span>
          </span>
        ) : (
          '—'
        ),
    },
    ...(fees
      ? [
          {
            key: 'fees',
            header: 'Fees due',
            right: true,
            wideOnly: true,
            cell: (s: Student) => (s.feeBalance ? <b className="text-heading">{rupees(s.feeBalance)}</b> : <span className="text-muted">None</span>),
          },
        ]
      : []),
  ];
  return <Table label="Students" columns={columns} rows={rows} rowKey={(s) => s.id} onRowClick={(s) => onOpen(s.id)} />;
};
