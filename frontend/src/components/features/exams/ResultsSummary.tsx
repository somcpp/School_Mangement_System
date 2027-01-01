/**
 * @file ResultsSummary.tsx
 * @description How an exam went: subjects, grades and classes. One class also lists its students,
 * each with a report card.
 */
import React, { useState } from 'react';
import { Bars, Head } from '../../show';
import { Empty, ErrorNote, Loading, Pager, Panel, Pill, Table } from '../../ui';
import { useClassResults } from '../../../hooks';
import type { ExamSummary } from '../../../services';
import { bySubject, GRADES, gradeTone } from './exam-view';
import { ReportCardDialog } from './ReportCardDialog';
import { SubjectBars } from './SubjectBars';

const PAGE = 12;

const ClassList: React.FC<{ examId: string; classId: string; name: string; papers: number }> = ({ examId, classId, name, papers }) => {
  const query = useClassResults(examId, classId);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState('');
  const rows = query.data ?? [];
  return (
    <Panel>
      <Head title={`${name}, student by student`} note="Open a student for their report card" />
      {query.isPending ? (
        <Loading rows={6} />
      ) : query.isError ? (
        <ErrorNote error={query.error} what="this class" onRetry={() => void query.refetch()} />
      ) : !rows.length ? (
        <Empty title="No students in this class" />
      ) : (
        <>
          <Table
            label={`Results of ${name}`}
            rows={rows.slice((page - 1) * PAGE, page * PAGE)}
            rowKey={(r) => r.id}
            onRowClick={(r) => r.papers > 0 && setOpen(r.id)}
            columns={[
              { key: 'name', header: 'Student', cell: (r) => <b className="font-semibold text-heading">{r.name}</b> },
              { key: 'section', header: 'Section', wideOnly: true, cell: (r) => r.section },
              { key: 'papers', header: 'Marks in', wideOnly: true, cell: (r) => `${r.papers} of ${papers}` },
              { key: 'below', header: 'Below pass', wideOnly: true, cell: (r) => (r.belowPass ? <Pill tone="risk">{r.belowPass} {r.belowPass === 1 ? 'subject' : 'subjects'}</Pill> : 'None') },
              { key: 'total', header: 'Total', right: true, cell: (r) => (r.percentage === null ? 'No marks' : <b>{r.percentage}%</b>) },
              { key: 'grade', header: 'Grade', right: true, cell: (r) => r.grade && <Pill tone={gradeTone(r.grade)}>{r.grade}</Pill> },
            ]}
          />
          <Pager page={page} pageSize={PAGE} total={rows.length} onPage={setPage} />
        </>
      )}
      {open && <ReportCardDialog examId={examId} studentId={open} onClose={() => setOpen('')} />}
    </Panel>
  );
};

interface Props {
  summary: ExamSummary;
  /** Empty for every class. */
  classId: string;
  onClass: (id: string) => void;
}

export const ResultsSummary: React.FC<Props> = ({ summary, classId, onClass }) => {
  const papers = summary.papers.filter((p) => !classId || p.classId === classId);
  const classes = summary.classes.filter((c) => !classId || c.id === classId);
  const subjects = bySubject(papers);
  const grades = GRADES.map((grade) => ({ x: grade, students: classes.reduce((sum, c) => sum + (c.grades[grade] ?? 0), 0) }));
  const total = grades.reduce((sum, g) => sum + g.students, 0);
  const average = total ? Math.round((classes.reduce((sum, c) => sum + (c.average ?? 0) * c.withMarks, 0) / total) * 10) / 10 : 0;

  if (!total) {
    return <Panel><Empty title="No marks to show yet">Averages and grades appear here as soon as marks are entered.</Empty></Panel>;
  }
  return (
    <>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Panel>
          <Head title="Average by subject" note={`${average}% overall`} />
          <SubjectBars subjects={subjects} />
        </Panel>
        <Panel>
          <Head title="Students in each grade" note={`${total} students so far`} />
          <Bars label="Students in each grade" data={grades} series={[{ key: 'students', name: 'Students', tone: 'deep' }]} height={232} />
        </Panel>
      </div>
      {classId ? (
        <ClassList key={classId} examId={summary.exam.id} classId={classId} name={classes[0]?.name ?? ''} papers={papers.length} />
      ) : (
        <Panel>
          <Head title="Class by class" note="Open a class to see its students" />
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {classes.map((c) => {
              const needHelp = c.grades.F ?? 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onClass(c.id)}
                  className="rounded-2xl bg-surface-raised px-4 py-3 text-left transition-colors hover:bg-second-soft"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <b className="text-sm text-heading">{c.name}</b>
                    <b className="text-lg text-heading">{c.average === null ? 'No marks' : `${c.average}%`}</b>
                  </span>
                  <span className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                    {[['ok', ['A+', 'A']], ['second', ['B+', 'B']], ['amber', ['C', 'D']], ['risk', ['F']]].map(([tone, of]) => {
                      const count = (of as string[]).reduce((sum, g) => sum + (c.grades[g] ?? 0), 0);
                      return count > 0 && <i key={tone as string} data-tone={tone as string} className="bg-tone" style={{ flex: count }} />;
                    })}
                  </span>
                  <span className="mt-1.5 block text-xs text-muted">
                    {c.withMarks} of {c.students} students{needHelp ? `, ${needHelp} with grade F` : ''}
                  </span>
                </button>
              );
            })}
          </div>
          <p aria-hidden className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {[['ok', 'A+ and A'], ['second', 'B+ and B'], ['amber', 'C and D'], ['risk', 'F']].map(([tone, name]) => (
              <span key={tone} className="inline-flex items-center gap-1.5"><i data-tone={tone} className="size-2.25 rounded-[3px] bg-tone" />{name}</span>
            ))}
          </p>
        </Panel>
      )}
    </>
  );
};
