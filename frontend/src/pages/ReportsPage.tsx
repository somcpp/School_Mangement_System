/**
 * @file ReportsPage.tsx
 * @description Attendance, results and fees of a school. An admin sees their own school; the
 * platform team picks a school, and sees attendance and fees.
 */
import React, { useState } from 'react';
import { AttendanceReport, FeesReport, ResultsReport } from '../components/features/reports';
import { Empty, ErrorNote, Loading, Panel, SelectField, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useSchools } from '../hooks';

type Report = 'attendance' | 'results' | 'fees';
const REPORTS: { value: Report; label: string }[] = [
  { value: 'attendance', label: 'Attendance' },
  { value: 'results', label: 'Results' },
  { value: 'fees', label: 'Fees' },
];

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const platform = user?.role === 'SUPER_ADMIN';
  const [report, setReport] = useState<Report>('attendance');
  const [picked, setPicked] = useState('');
  const query = useSchools(platform);
  const schools = platform ? (query.data?.schools ?? []) : [];
  const schoolId = platform ? picked || schools[0]?.id : undefined;

  if (!platform && user?.role !== 'SCHOOL_ADMIN') {
    return <Panel><Empty title="Reports are for the school office">Ask the office if you need figures for your class.</Empty></Panel>;
  }
  if (platform && query.isPending) return <Panel><Loading rows={7} /></Panel>;
  if (platform && query.isError) return <ErrorNote error={query.error} what="schools" onRetry={() => void query.refetch()} />;
  if (platform && !schoolId) return <Panel><Empty title="No schools yet">Reports appear once a school joins.</Empty></Panel>;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs label="Report" className="bg-surface" value={report} onChange={setReport} options={REPORTS.filter((r) => !platform || r.value !== 'results')} />
        {platform && (
          <SelectField label="School" className="flex items-center gap-2 [&_label]:mb-0" value={schoolId} onChange={(e) => setPicked(e.target.value)}>
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectField>
        )}
      </div>
      {report === 'attendance' && <AttendanceReport key={schoolId} schoolId={schoolId} />}
      {report === 'results' && <ResultsReport />}
      {report === 'fees' && <FeesReport schoolId={schoolId} />}
    </div>
  );
};

export default ReportsPage;
