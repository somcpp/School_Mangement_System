/**
 * @file SectionRoster.tsx
 * @description The students of one section: everyone, the best marks, or those who need help.
 */
import React, { useState } from 'react';
import { uploadService } from '../../../services';
import type { SectionOverview } from '../../../types';
import { Head, Meter } from '../../show';
import { Avatar, Empty, Panel, Table, Tabs, type Column } from '../../ui';

type Student = SectionOverview['students'][number];
type View = 'all' | 'top' | 'low';

export const SectionRoster: React.FC<{ section: SectionOverview; onOpen: (studentId: string) => void }> = ({ section, onOpen }) => {
  const [view, setView] = useState<View>('all');
  const { needed } = section.attendance;

  const rows: Record<View, Student[]> = {
    all: section.students,
    top: section.students
      .filter((s) => s.average !== null)
      .sort((a, b) => b.average! - a.average!)
      .slice(0, 10),
    low: section.students.filter((s) => s.attendance !== null && s.attendance < needed).sort((a, b) => a.attendance! - b.attendance!),
  };
  const columns: Column<Student>[] = [
    view === 'top'
      ? { key: 'place', header: 'Place', cell: (s) => <b className="text-heading">{rows.top.indexOf(s) + 1}</b> }
      : { key: 'roll', header: 'Roll', cell: (s) => s.rollNumber ?? '—' },
    {
      key: 'name',
      header: 'Student',
      cell: (s) => (
        <span className="flex items-center gap-2.5">
          <Avatar name={s.name} src={uploadService.getFileUrl(s.avatarUrl)} size={32} />
          <b className="font-semibold text-heading">{s.name}</b>
        </span>
      ),
    },
    {
      key: 'attendance',
      header: 'Attendance',
      cell: (s) =>
        s.attendance === null ? (
          <span className="text-xs text-muted">None yet</span>
        ) : (
          <span className="flex items-center gap-2.5 sm:w-34">
            <Meter label="Attendance" value={s.attendance} mark={needed} tone={s.attendance < needed ? 'risk' : undefined} className="max-sm:hidden" />
            <b className={s.attendance < needed ? 'text-risk' : 'text-heading'}>{Math.round(s.attendance)}%</b>
          </span>
        ),
    },
    {
      key: 'average',
      header: 'Average',
      right: true,
      cell: (s) => (s.average === null ? <span className="text-muted">—</span> : <b className="text-heading">{Math.round(s.average)}%</b>),
    },
  ];

  return (
    <Panel>
      <Head
        title="Students"
        action={
          <Tabs
            label="Which students"
            value={view}
            onChange={setView}
            options={[
              { value: 'all', label: `All ${rows.all.length}` },
              { value: 'top', label: 'Top marks' },
              { value: 'low', label: `Below ${needed}%: ${rows.low.length}` },
            ]}
          />
        }
      />
      {rows[view].length === 0 ? (
        <Empty title={view === 'all' ? 'No students yet' : view === 'top' ? 'No marks yet' : `Nobody is below ${needed}%`} />
      ) : (
        <div className={view === 'all' ? 'max-h-130 overflow-y-auto' : undefined}>
          <Table label="Students in this section" columns={columns} rows={rows[view]} rowKey={(s) => s.id} onRowClick={(s) => onOpen(s.id)} />
        </div>
      )}
    </Panel>
  );
};
