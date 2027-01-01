/**
 * @file AttendanceReport.tsx
 * @description Attendance of one class over some days: the rate, how it moved, how the other
 * classes did, and every student with the lowest first.
 */
import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { Columns, DateBlock, Head, Hero, HeroFact, Meter, Row, Rows, Trend } from '../../show';
import { Button, Empty, ErrorNote, Loading, Pager, Panel, Pill, SelectField, Table, TextField } from '../../ui';
import { useAttendanceReport, useReportClasses } from '../../../hooks';
import { downloadCsv } from '../../../lib/csv';
import { cn, todayInIndia } from '../../../lib/utils';
import type { AttendanceReportData } from '../../../services';
import { dateRange, weekday } from '../exams/exam-view';
import { addDays, ATTENDANCE_MINIMUM, attendancePoints } from './report-view';

const PAGE = 10;

const Report: React.FC<{ data: AttendanceReportData; className: string; onClass: (id: string) => void }> = ({ data, className, onClass }) => {
  const [page, setPage] = useState(1);
  const rate = data.overallAttendanceRate;
  const counted = data.students.filter((s) => s.percentage !== null);
  const low = counted.filter((s) => s.percentage! < ATTENDANCE_MINIMUM);
  const rows = [...data.students].sort((a, b) => (a.percentage ?? 101) - (b.percentage ?? 101));
  const { weekly, points } = attendancePoints(data.days);
  const from = Math.max(0, Math.min(60, ...points.map((p) => Math.floor(p.rate / 20) * 20)));

  const quiet = [...data.days].filter((d) => d.absent > 0).sort((a, b) => a.rate - b.rate).slice(0, 5);

  const side = (
    <>
    <Panel>
      <Head title="Every class" note="Same days" />
      <ul className="grid gap-1">
        {data.classes.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-pressed={c.id === data.classId}
              onClick={() => onClass(c.id)}
              className={cn('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm', c.id === data.classId ? 'bg-second-soft' : 'hover:bg-surface-raised')}
            >
              <span className="w-16 shrink-0 font-semibold text-heading">{c.name}</span>
              {c.rate === null ? <span className="text-xs text-muted">No registers</span> : (
                <>
                  <Meter label={c.name} value={c.rate} mark={ATTENDANCE_MINIMUM} tone={c.rate < ATTENDANCE_MINIMUM ? 'risk' : undefined} />
                  <b className="w-12 text-right">{c.rate}%</b>
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">The line marks {ATTENDANCE_MINIMUM}%, the least a student needs.</p>
    </Panel>
    {quiet.length > 0 && (
      <Panel>
        <Head title="Lowest days" />
        <Rows>
          {quiet.map((d) => (
            <Row key={d.date} lead={<DateBlock date={d.date} tone="second" />} title={`${d.rate}% in school`} note={`${weekday(d.date)}, ${d.absent} absent`} />
          ))}
        </Rows>
      </Panel>
    )}
    </>
  );

  return (
    <Columns side={side} wide>
      {rate === null ? (
        <Panel><Empty title="No registers in these days">Choose other dates, or take attendance for {className} first.</Empty></Panel>
      ) : (
        <>
          <Hero
            kicker={`${className}, ${dateRange(data.dateRange.startDate, data.dateRange.endDate)}`}
            title={`${rate}% attendance`}
            aside={<HeroFact label={`Below ${ATTENDANCE_MINIMUM}%`} value={low.length} note={`of ${counted.length} students`} />}
          >
            {data.days.length} school {data.days.length === 1 ? 'day' : 'days'}, {data.students.reduce((sum, s) => sum + s.absentDays, 0)} absences in all. Late counts as present, half a day as half.
          </Hero>
          <Panel>
            <Head title={weekly ? 'Attendance by week' : 'Attendance by day'} note={className} />
            <Trend
              label={`Attendance of ${className}`}
              data={points}
              series={[{ key: 'rate', name: 'Attendance', tone: 'accent' }]}
              mark={{ value: ATTENDANCE_MINIMUM, name: `${ATTENDANCE_MINIMUM}% needed` }}
              domain={[from, 100]}
              ticks={[0, 20, 40, 60, 80, 100].filter((t) => t >= from)}
              unit="%"
              height={220}
            />
          </Panel>
        </>
      )}
      {rows.length > 0 && rate !== null && (
        <Panel>
          <Head title="Students" note="Lowest attendance first" />
          <Table
            label={`Attendance of each student in ${className}`}
            rows={rows.slice((page - 1) * PAGE, page * PAGE)}
            rowKey={(s) => s.id}
            columns={[
              { key: 'name', header: 'Student', cell: (s) => <b className="font-semibold text-heading">{s.name}</b> },
              { key: 'section', header: 'Section', wideOnly: true, cell: (s) => s.section },
              { key: 'days', header: 'In school', right: true, cell: (s) => `${s.presentDays + s.halfDays / 2} of ${s.totalDays}` },
              { key: 'late', header: 'Late', right: true, wideOnly: true, cell: (s) => s.lateDays },
              { key: 'absent', header: 'Absent', right: true, wideOnly: true, cell: (s) => s.absentDays },
              {
                key: 'rate', header: 'Attendance', right: true,
                cell: (s) => s.percentage === null ? 'None yet' : s.percentage < ATTENDANCE_MINIMUM ? <Pill tone="risk">{s.percentage}%, low</Pill> : <b>{s.percentage}%</b>,
              },
            ]}
          />
          <Pager page={page} pageSize={PAGE} total={rows.length} onPage={setPage} />
        </Panel>
      )}
    </Columns>
  );
};

export const AttendanceReport: React.FC<{ schoolId?: string }> = ({ schoolId }) => {
  const today = todayInIndia();
  const classes = useReportClasses(schoolId);
  const [picked, setPicked] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [startDate, setStart] = useState(addDays(today, -29));
  const [endDate, setEnd] = useState(today);
  const cls = classes.data?.find((c) => c.id === picked) ?? classes.data?.[0];
  const query = useAttendanceReport({ classId: cls?.id ?? '', sectionId: sectionId || undefined, startDate, endDate, schoolId });
  const choose = (id: string) => {
    setPicked(id);
    setSectionId('');
  };
  const section = cls?.sections.find((s) => s.id === sectionId);
  const title = cls ? `${cls.name}${section ? ` ${section.name}` : ''}` : '';

  if (classes.isPending) return <Panel><Loading rows={7} /></Panel>;
  if (classes.isError) return <ErrorNote error={classes.error} what="classes" onRetry={() => void classes.refetch()} />;
  if (!cls) return <Panel><Empty title="No classes yet">Add classes first. Their attendance then appears here.</Empty></Panel>;

  const download = () =>
    query.data &&
    downloadCsv(`attendance ${title} ${startDate} to ${endDate}.csv`, [
      ['Admission number', 'Student', 'Section', 'School days', 'Present', 'Of these late', 'Half days', 'Absent', 'Attendance %'],
      ...query.data.students.map((s) => [s.admissionNo, s.name, s.section, s.totalDays, s.presentDays, s.lateDays, s.halfDays, s.absentDays, s.percentage]),
    ]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Panel className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <SelectField className="sm:w-36" label="Class" value={cls.id} onChange={(e) => choose(e.target.value)}>
          {classes.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <SelectField className="sm:w-36" label="Section" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
          <option value="">All sections</option>
          {cls.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </SelectField>
        <TextField className="sm:w-40" label="From" type="date" value={startDate} max={endDate} onChange={(e) => e.target.value && setStart(e.target.value)} />
        <TextField className="sm:w-40" label="To" type="date" value={endDate} min={startDate} max={today} onChange={(e) => e.target.value && setEnd(e.target.value)} />
        <Button variant="second" className="max-sm:col-span-2 sm:ml-auto" onClick={download} disabled={!query.data?.students.length}><Download aria-hidden /> Download</Button>
      </Panel>
      {query.isPending ? (
        <Panel><Loading rows={7} label="Loading attendance" /></Panel>
      ) : query.isError ? (
        <ErrorNote error={query.error} what="attendance" onRetry={() => void query.refetch()} />
      ) : (
        <Report key={`${cls.id}${sectionId}`} data={query.data} className={title} onClass={choose} />
      )}
    </div>
  );
};
