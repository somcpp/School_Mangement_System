/**
 * @file Tests.tsx
 * @description How tests in one subject went, beside the class average, and the papers ahead.
 */
import React from 'react';
import { subjectLook } from '../../../lib/tones';
import { clock } from '../../../lib/schoolDay';
import { Bars, DateBlock, Head, Row, Rows, Trend } from '../../show';
import { Empty, Panel, Pill, Table } from '../../ui';
import type { SubjectTests } from './subject';

/** A line once there are two tests to join, bars for a single one. */
export const MarksChart: React.FC<{ tests: SubjectTests; subject: string; bars?: boolean }> = ({ tests, subject, bars = false }) => {
  const { tone } = subjectLook(subject);
  const data = tests.results.map((r) => ({ x: r.exam.name, mine: Math.round(r.percentage), average: r.classAverage }));
  const hasAverage = data.some((d) => d.average !== null);
  const props = {
    label: `${subject} marks in each test`,
    data,
    unit: '%',
    domain: [0, 100] as [number, number],
    ticks: [0, 25, 50, 75, 100],
    height: 190,
    series: [{ key: 'mine', name: 'You', tone }, ...(hasAverage ? [{ key: 'average', name: 'Class average', tone: 'deep' as const }] : [])],
  };
  return bars || data.length < 2 ? <Bars {...props} /> : <Trend {...props} />;
};

export const Upcoming: React.FC<{ tests: SubjectTests; subject: string }> = ({ tests, subject }) => (
  <Rows>
    {tests.upcoming.map((t) => (
      <Row
        key={t.id}
        lead={<DateBlock date={t.examDate} tone={subjectLook(subject).tone} />}
        title={t.exam.name}
        note={[`${clock(t.startTime)} to ${clock(t.endTime)}`, t.roomNumber].filter(Boolean).join(', ')}
        end={<Pill tone="quiet">{t.maxMarks} marks</Pill>}
      />
    ))}
  </Rows>
);

export const TestsTab: React.FC<{ tests: SubjectTests; subject: string }> = ({ tests, subject }) => {
  if (!tests.results.length && !tests.upcoming.length) {
    return (
      <Panel>
        <Empty title={`No ${subject} tests yet`}>Dates appear when the school plans an exam, and marks when it publishes the results.</Empty>
      </Panel>
    );
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {tests.upcoming.length > 0 && (
        <Panel className="lg:col-span-2">
          <Head title="Coming up" />
          <Upcoming tests={tests} subject={subject} />
        </Panel>
      )}
      {tests.results.length > 0 && (
        <>
          <Panel>
            <Head title="You and the class" />
            <MarksChart tests={tests} subject={subject} bars />
          </Panel>
          <Panel>
            <Head title="Results" />
            <Table
              label={`${subject} results`}
              rows={[...tests.results].reverse()}
              rowKey={(r) => r.exam.id}
              columns={[
                { key: 'exam', header: 'Test', cell: (r) => <b className="text-heading">{r.exam.name}</b> },
                { key: 'marks', header: 'Marks', right: true, cell: (r) => `${r.marksObtained}/${r.maxMarks}` },
                { key: 'grade', header: 'Grade', right: true, cell: (r) => r.grade },
                { key: 'pass', header: 'Result', cell: (r) => <Pill tone={r.status === 'PASSED' ? 'ok' : 'risk'}>{r.status === 'PASSED' ? 'Passed' : 'Not passed'}</Pill> },
              ]}
            />
            {tests.results.at(-1)?.remarks && <p className="mt-3 text-sm text-muted">Teacher: {tests.results.at(-1)?.remarks}</p>}
          </Panel>
        </>
      )}
    </div>
  );
};
