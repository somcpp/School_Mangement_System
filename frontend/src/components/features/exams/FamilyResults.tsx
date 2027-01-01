/**
 * @file FamilyResults.tsx
 * @description Results for a student or a parent: how the last exam went, each subject beside the
 * class, every exam so far, and the papers ahead.
 */
import React, { useState } from 'react';
import { FileText } from 'lucide-react';
import { Bars, Chain, Columns, DateBlock, Head, Hero, IconDot, Meter, Ring, Row, Rows, Trend } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel, Pill, Tabs } from '../../ui';
import { useSelectedChild, useStudentResults } from '../../../hooks';
import { subjectLook } from '../../../lib/tones';
import type { ComingPaper, ReportCardResponse, StudentResults } from '../../../services';
import { gradeTone, inDays, roomText, shortDate, times } from './exam-view';
import { ReportCardDialog } from './ReportCardDialog';

const change = (now: number, before?: number) => {
  if (before === undefined) return null;
  const diff = Math.round((now - before) * 10) / 10;
  return diff === 0 ? 'Same as last time' : `${Math.abs(diff)} points ${diff > 0 ? 'up' : 'down'}`;
};

const Coming: React.FC<{ papers: ComingPaper[] }> = ({ papers }) => (
  <Panel>
    <Head title="Next papers" note={papers[0]?.exam.name} />
    {papers.length ? (
      <Rows>
        {papers.slice(0, 6).map((p) => (
          <Row
            key={p.id}
            lead={<DateBlock date={p.examDate} tone={subjectLook(p.subject).tone} />}
            title={p.subject}
            note={`${times(p)}${roomText(p.roomNumber)}`}
            end={<span className="text-xs text-muted">{inDays(p.examDate)}</span>}
          />
        ))}
      </Rows>
    ) : (
      <p className="text-sm text-muted">No papers on the date sheet.</p>
    )}
  </Panel>
);

const Subjects: React.FC<{ card: ReportCardResponse; before?: ReportCardResponse }> = ({ card, before }) => {
  const compared = card.results.some((r) => r.classAverage !== null);
  return (
    <Panel>
      <Head title="Subject by subject" note={compared ? <span className="inline-flex items-center gap-1.5"><i className="h-3.5 w-0.5 bg-risk" aria-hidden />Class average</span> : undefined} />
      <ul className="divide-y divide-border">
        {card.results.map((r) => {
          const { tone, icon } = subjectLook(r.subjectName);
          const then = before?.results.find((b) => b.subjectName === r.subjectName)?.percentage;
          return (
            <li key={r.subjectName} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 py-3 first:pt-0 last:pb-0">
              <IconDot icon={icon} tone={tone} square size={42} />
              <div className="min-w-0">
                <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                  <b className="text-sm text-heading">{r.subjectName}</b>
                  <span className="text-xs text-muted">
                    {[r.classAverage !== null && `Class ${r.classAverage}%`, change(r.percentage, then)].filter(Boolean).join(', ')}
                  </span>
                </p>
                <Meter
                  label={`${r.subjectName}${r.classAverage !== null ? `, class average ${r.classAverage}%` : ''}`}
                  value={r.percentage}
                  mark={r.classAverage ?? undefined}
                  tone={tone}
                  className="h-2.5"
                />
                {r.remarks && <p className="mt-2 text-xs text-muted">{r.remarks}</p>}
              </div>
              <span className="flex w-24 items-center justify-end gap-2.5">
                <span className="text-sm"><b className="text-base text-heading">{r.marksObtained}</b><span className="text-muted">/{r.maxMarks}</span></span>
                <Pill tone={gradeTone(r.grade)}>{r.grade}</Pill>
              </span>
            </li>
          );
        })}
      </ul>
      {card.withoutMarks.length > 0 && <p className="mt-3 text-xs text-muted">No marks recorded for {card.withoutMarks.join(', ')}.</p>}
    </Panel>
  );
};

/** The whole year: what came back, what is being marked, and what is next. */
const Year: React.FC<{ data: StudentResults }> = ({ data }) => {
  const next = data.upcoming[0];
  const steps = [
    ...data.reportCards.map((c) => ({
      id: c.exam.id,
      title: c.exam.name,
      note: shortDate(c.exam.startDate),
      tone: 'ok' as const,
      end: <b className="text-sm text-heading">{c.summary.overallPercentage}%</b>,
    })),
    ...data.waiting.map((e) => ({ id: e.id, title: e.name, note: 'Results not published yet', tone: 'amber' as const, end: undefined })),
    ...(next
      ? [{ id: next.exam.id, title: next.exam.name, note: `From ${shortDate(next.examDate)}`, state: 'now' as const, end: <span className="text-xs">{inDays(next.examDate)}</span> }]
      : []),
  ];
  return steps.length > 0 && (
    <Panel>
      <Head title="Exams this year" />
      <Chain label="Exams this year" steps={steps} />
    </Panel>
  );
};

const Results: React.FC<{ data: StudentResults; mine: boolean }> = ({ data, mine }) => {
  const { reportCards: cards, upcoming } = data;
  const [picked, setPicked] = useState('');
  const [printing, setPrinting] = useState(false);
  const index = Math.max(0, picked ? cards.findIndex((c) => c.exam.id === picked) : cards.length - 1);
  const card = cards[index];
  const before = cards[index - 1];
  const side = <><Year data={data} /><Coming papers={upcoming} /></>;

  if (!card) {
    return (
      <Columns side={side} wide>
        <Panel><Empty title="No results yet">Marks and grades appear here when the school publishes them.</Empty></Panel>
      </Columns>
    );
  }
  const { summary } = card;
  const best = [...card.results].sort((a, b) => b.percentage - a.percentage)[0];
  const below = card.results.filter((r) => r.status === 'FAILED').map((r) => r.subjectName);
  const moved = before && change(summary.overallPercentage, before.summary.overallPercentage);

  return (
    <Columns side={side} wide>
      {cards.length > 1 && (
        <Tabs label="Exam" className="justify-self-start bg-surface" value={card.exam.id} onChange={setPicked} options={cards.map((c) => ({ value: c.exam.id, label: c.exam.name }))} />
      )}
      <Hero
        kicker={`${card.exam.name}, ${card.exam.academicYear}`}
        title={`${summary.totalMarksObtained} of ${summary.totalMaxMarks} marks, grade ${summary.overallGrade}`}
        actions={<Button variant="accent" onClick={() => setPrinting(true)}><FileText aria-hidden /> Report card</Button>}
        aside={<Ring value={summary.overallPercentage} label="Overall" size={124} onDeep>{summary.overallPercentage}%</Ring>}
      >
        {below.length
          ? `Below the pass mark in ${below.join(' and ')}.`
          : `${mine ? 'Your best' : 'Best'} subject is ${best.subjectName} at ${best.percentage}%.`}
        {moved && ` Overall ${moved.toLowerCase()}${moved.startsWith('Same') ? '' : ` since ${before.exam.name}`}.`}
      </Hero>
      <Subjects card={card} before={before} />
      {cards.length === 2 && (
        <Panel>
          <Head title="The two exams side by side" note="Percentage in each subject" />
          <div className="relative overflow-x-auto">
            <div className="min-w-130">
              <Bars
                label="Percentage in each subject, both exams"
                data={cards[1].results.map((r) => ({
                  x: r.subjectName,
                  first: cards[0].results.find((b) => b.subjectName === r.subjectName)?.percentage ?? null,
                  second: r.percentage,
                }))}
                series={[
                  { key: 'first', name: cards[0].exam.name, tone: 'accent' },
                  { key: 'second', name: cards[1].exam.name, tone: 'deep' },
                ]}
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                unit="%"
                height={200}
              />
            </div>
          </div>
        </Panel>
      )}
      {cards.length > 2 && (
        <Panel>
          <Head title="Exam by exam" note="Overall percentage" />
          <Trend
            label="Overall percentage in each exam"
            data={cards.map((c) => ({ x: c.exam.name, you: c.summary.overallPercentage }))}
            series={[{ key: 'you', name: mine ? 'You' : data.student.fullName, tone: 'accent' }]}
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            unit="%"
            height={160}
          />
        </Panel>
      )}
      {printing && <ReportCardDialog examId={card.exam.id} studentId={card.student.id} card={card} onClose={() => setPrinting(false)} />}
    </Columns>
  );
};

/** One student's results. `mine` when it is the student looking. */
export const FamilyResults: React.FC<{ studentId: string; mine: boolean }> = ({ studentId, mine }) => {
  const query = useStudentResults(studentId);
  if (query.isPending) return <Panel><Loading rows={7} label="Loading results" /></Panel>;
  if (query.isError) return <ErrorNote error={query.error} what="results" onRetry={() => void query.refetch()} />;
  return <Results key={studentId} data={query.data} mine={mine} />;
};

export const ParentResults: React.FC = () => {
  const { childrenQuery, children, selectedChildId, setSelectedChildId } = useSelectedChild();
  if (childrenQuery.isPending) return <Panel><Loading rows={7} /></Panel>;
  if (childrenQuery.isError) return <ErrorNote error={childrenQuery.error} what="your children" onRetry={() => void childrenQuery.refetch()} />;
  if (!selectedChildId) return <Panel><Empty title="No child is linked to your account">Ask the school office to link your child.</Empty></Panel>;
  return (
    <div className="grid gap-4">
      {children.length > 1 && (
        <Tabs label="Child" className="justify-self-start bg-surface" value={selectedChildId} onChange={setSelectedChildId} options={children.map((c) => ({ value: c.id, label: c.firstName }))} />
      )}
      <FamilyResults studentId={selectedChildId} mine={false} />
    </div>
  );
};
