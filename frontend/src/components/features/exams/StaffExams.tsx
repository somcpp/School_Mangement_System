/**
 * @file StaffExams.tsx
 * @description Exams for the office and teachers: pick an exam, see how far it is, then its
 * results, marks or date sheet. A link can open one directly: /exams?exam=<id>&tab=marks.
 */
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Empty, ErrorNote, Loading, Panel, SelectField, Tabs } from '../../ui';
import { useExams, useExamSummary } from '../../../hooks';
import type { ExamPaper, ExamSummary } from '../../../services';
import { DateSheet } from './DateSheet';
import { ExamForm, PaperForm } from './ExamForms';
import { ExamPicker } from './ExamPicker';
import { ExamStages } from './ExamStages';
import { MarksEntry } from './MarksEntry';
import { MarksGrid } from './MarksGrid';
import { MarksList } from './MarksList';
import { ResultsSummary } from './ResultsSummary';
import { firstTab, mostUseful, type ExamTab } from './exam-view';

const TABS: { value: ExamTab; label: string }[] = [
  { value: 'results', label: 'Results' },
  { value: 'marks', label: 'Marks' },
  { value: 'dates', label: 'Date sheet' },
];

const OneExam: React.FC<{ summary: ExamSummary; isAdmin: boolean; tab: ExamTab; onTab: (tab: ExamTab) => void }> = ({
  summary,
  isAdmin,
  tab,
  onTab,
}) => {
  const [classId, setClassId] = useState('');
  const [paperId, setPaperId] = useState('');
  const [adding, setAdding] = useState(false);
  const { papers, classes, exam } = summary;
  const paper = papers.find((p) => p.id === paperId);
  const enter = (p: ExamPaper) => {
    onTab('marks');
    setPaperId(p.id);
  };

  // While marks are being typed, the sheet has the screen to itself.
  if (paper && tab === 'marks') return <MarksEntry key={paper.id} paper={paper} onClose={() => setPaperId('')} />;
  return (
    <>
      <ExamStages summary={summary} isAdmin={isAdmin} onEnter={enter} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs label="Show" value={tab} onChange={onTab} options={TABS} className="bg-surface" />
        {classes.length > 1 && (
          <SelectField label="Class" className="flex items-center gap-2 [&_label]:mb-0" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">{isAdmin ? 'Every class' : 'All my classes'}</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
        )}
      </div>
      {tab === 'results' && <ResultsSummary summary={summary} classId={classId} onClass={setClassId} />}
      {tab === 'marks' && !classId && classes.length > 1 && (
        <MarksGrid papers={papers} status={exam.status} isAdmin={isAdmin} onOpen={enter} />
      )}
      {tab === 'marks' && (classId || classes.length < 2) && (
        <MarksList papers={papers.filter((p) => !classId || p.classId === classId)} status={exam.status} isAdmin={isAdmin} onOpen={enter} />
      )}
      {tab === 'dates' && <DateSheet papers={papers} classId={classId} onAdd={isAdmin && exam.status !== 'PUBLISHED' ? () => setAdding(true) : undefined} />}
      {adding && <PaperForm summary={summary} classId={classId} onClose={() => setAdding(false)} />}
    </>
  );
};

export const StaffExams: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const [params, setParams] = useSearchParams();
  const [making, setMaking] = useState(false);
  const exams = useExams();
  const list = exams.data ?? [];
  const chosen = (list.find((e) => e.id === params.get('exam')) ?? mostUseful(list))?.id;
  const summary = useExamSummary(chosen);
  const asked = TABS.find((t) => t.value === params.get('tab'))?.value;
  const go = (exam: string, tab?: ExamTab) => setParams(tab ? { exam, tab } : { exam }, { replace: true });

  const form = making && (
    <ExamForm
      onClose={() => setMaking(false)}
      onMade={(id) => {
        setMaking(false);
        go(id, 'dates');
      }}
    />
  );
  if (exams.isPending) return <Panel><Loading rows={7} label="Loading exams" /></Panel>;
  if (exams.isError) return <ErrorNote error={exams.error} what="exams" onRetry={() => void exams.refetch()} />;
  if (!list.length) {
    return (
      <Panel>
        <Empty title="No exams yet" action={isAdmin && <Button onClick={() => setMaking(true)}>Add the first exam</Button>}>
          {isAdmin ? 'Add an exam, then its papers. Marks and results follow.' : 'Exams appear here when the school office adds them.'}
        </Empty>
        {form}
      </Panel>
    );
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[232px_minmax(0,1fr)]">
      <ExamPicker exams={list} chosen={chosen} onChoose={(id) => go(id)} onAdd={isAdmin ? () => setMaking(true) : undefined} />
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
        {summary.isPending ? (
          <Panel><Loading rows={7} label="Loading this exam" /></Panel>
        ) : summary.isError ? (
          <ErrorNote error={summary.error} what="this exam" onRetry={() => void summary.refetch()} />
        ) : (
          <OneExam
            key={chosen}
            summary={summary.data}
            isAdmin={isAdmin}
            tab={asked ?? firstTab(summary.data)}
            onTab={(tab) => go(chosen!, tab)}
          />
        )}
      </div>
      {form}
    </div>
  );
};
