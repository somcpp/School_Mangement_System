/**
 * @file ResultsReport.tsx
 * @description How one exam went across the school: the average, each class, each subject, and a
 * table to download.
 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Bars, Columns, Head, Hero, HeroFact } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel, SelectField, Table } from '../../ui';
import { useExams, useExamSummary } from '../../../hooks';
import { downloadCsv } from '../../../lib/csv';
import type { ExamSummary } from '../../../services';
import { bySubject, dateRange, GRADES } from '../exams/exam-view';
import { SubjectBars } from '../exams/SubjectBars';

const Report: React.FC<{ summary: ExamSummary }> = ({ summary }) => {
  const marked = summary.classes.filter((c) => c.withMarks > 0);
  const students = marked.reduce((sum, c) => sum + c.withMarks, 0);
  if (!students) return <Panel><Empty title="No marks for this exam yet">The report fills in as teachers enter marks.</Empty></Panel>;
  const average = Math.round((marked.reduce((sum, c) => sum + c.average! * c.withMarks, 0) / students) * 10) / 10;
  const best = [...marked].sort((a, b) => b.average! - a.average!)[0];
  const top = marked.reduce((sum, c) => sum + (c.grades['A+'] ?? 0) + (c.grades.A ?? 0), 0);
  const waiting = summary.papers.filter((p) => p.marksIn < p.students).length;
  return (
    <>
      <Hero
        kicker={`${summary.exam.name}, ${dateRange(summary.exam.startDate, summary.exam.endDate)}`}
        title={`${average}% school average`}
        aside={<HeroFact label="Grade A or A+" value={top} note={`of ${students} students`} />}
      >
        {marked.length > 1 && `${best.name} did best with ${best.average}%. `}
        {waiting > 0 ? `${waiting} ${waiting === 1 ? 'paper is' : 'papers are'} still missing marks, so this can change.` : 'Every mark is in.'}
      </Hero>
      <Columns
        wide
        side={
          <Panel className="md:max-xl:col-span-2">
            <Head title="By subject" />
            <SubjectBars subjects={bySubject(summary.papers)} brief />
          </Panel>
        }
      >
        <Panel>
          <Head title="Average of each class" action={<Link className="text-xs font-semibold underline" to={`/exams?exam=${summary.exam.id}&tab=results`}>See students</Link>} />
          <Bars
            label="Average of each class"
            data={summary.classes.map((c) => ({ x: c.name, average: c.average }))}
            series={[{ key: 'average', name: 'Average', tone: 'deep' }]}
            highlight={marked.length > 1 ? best.name : undefined}
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            unit="%"
            height={258}
          />
        </Panel>
      </Columns>
      <Panel>
        <Head title="Students in each grade" />
        <Table
          label="Students in each grade, class by class"
          rows={summary.classes}
          rowKey={(c) => c.id}
          columns={[
            { key: 'name', header: 'Class', cell: (c) => <b className="font-semibold text-heading">{c.name}</b> },
            { key: 'in', header: 'With marks', right: true, cell: (c) => `${c.withMarks} of ${c.students}` },
            ...GRADES.map((g) => ({ key: g, header: g, right: true, wideOnly: true, cell: (c: ExamSummary['classes'][number]) => c.grades[g] ?? 0 })),
            { key: 'average', header: 'Average', right: true, cell: (c) => <b>{c.average === null ? 'None yet' : `${c.average}%`}</b> },
          ]}
        />
      </Panel>
    </>
  );
};

export const ResultsReport: React.FC = () => {
  const exams = useExams();
  const [picked, setPicked] = useState('');
  const list = exams.data ?? [];
  const exam = list.find((e) => e.id === picked) ?? list.find((e) => e.status === 'PUBLISHED') ?? list[0];
  const query = useExamSummary(exam?.id);

  if (exams.isPending) return <Panel><Loading rows={7} /></Panel>;
  if (exams.isError) return <ErrorNote error={exams.error} what="exams" onRetry={() => void exams.refetch()} />;
  if (!exam) return <Panel><Empty title="No exams yet">Results appear here after the first exam.</Empty></Panel>;

  const download = () =>
    query.data &&
    downloadCsv(`results ${exam.name}.csv`, [
      ['Class', 'Subject', 'Students', 'Marks in', 'Average %', 'Passed'],
      ...query.data.papers.map((p) => [p.className, p.subjectName, p.students, p.marksIn, p.average, p.passed]),
    ]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Panel className="flex flex-wrap items-end justify-between gap-3">
        <SelectField className="w-64 max-sm:flex-1" label="Exam" value={exam.id} onChange={(e) => setPicked(e.target.value)}>
          {list.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </SelectField>
        <Button variant="second" onClick={download} disabled={!query.data?.papers.length}><Download aria-hidden /> Download</Button>
      </Panel>
      {query.isPending ? (
        <Panel><Loading rows={7} label="Loading results" /></Panel>
      ) : query.isError ? (
        <ErrorNote error={query.error} what="results" onRetry={() => void query.refetch()} />
      ) : (
        <Report summary={query.data} />
      )}
    </div>
  );
};
