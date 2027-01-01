/** Schools with how full each one is. A row opens the school. */
import React from 'react';
import type { SchoolTenant } from '../../../services';
import { fullDate } from '../../../lib/dates';
import { Meter } from '../../show';
import { Avatar, Pill, Table, type Column } from '../../ui';
import { PLANS, STATES } from './words';

const COLUMNS: Column<SchoolTenant>[] = [
  {
    key: 'school',
    header: 'School',
    cell: (s) => (
      <span className="flex items-center gap-2.5">
        <Avatar name={s.name} size={34} />
        <span>
          <b className="block text-heading">{s.name}</b>
          <span className="text-xs text-muted">{s.code}</span>
        </span>
      </span>
    ),
  },
  {
    key: 'students',
    header: 'Students',
    cell: (s) => {
      const full = s.maxStudents > 0 ? (s.studentCount / s.maxStudents) * 100 : 0;
      return (
        <span className="flex items-center gap-3">
          <Meter label="Student places used" value={full} tone={full >= 90 ? 'risk' : undefined} className="w-24 flex-none max-sm:hidden" />
          <span>
            {s.studentCount.toLocaleString('en-IN')} <span className="text-muted">of {s.maxStudents.toLocaleString('en-IN')}</span>
          </span>
        </span>
      );
    },
  },
  { key: 'plan', header: 'Plan', wideOnly: true, cell: (s) => (s.currentPlan ? PLANS[s.currentPlan].name : 'None') },
  { key: 'ends', header: 'Plan ends', wideOnly: true, cell: (s) => (s.planEndsAt ? fullDate(s.planEndsAt) : 'No date') },
  { key: 'status', header: 'Status', cell: (s) => <Pill tone={STATES[s.status].pill}>{STATES[s.status].name}</Pill> },
];

export const SchoolTable: React.FC<{ schools: SchoolTenant[]; onOpen: (id: string) => void }> = ({ schools, onOpen }) => (
  <Table label="Schools" columns={COLUMNS} rows={schools} rowKey={(s) => s.id} onRowClick={(s) => onOpen(s.id)} />
);
