/**
 * @file ExamStages.tsx
 * @description The chosen exam: how far it has got, and the one thing to do next.
 */
import React, { useState } from 'react';
import { PencilLine, Send, Undo2 } from 'lucide-react';
import { Path } from '../../show';
import { Button, Dialog, toast } from '../../ui';
import { errorMessage } from '../../../lib/api';
import { todayInIndia } from '../../../lib/utils';
import { usePublishResults } from '../../../hooks';
import type { ExamPaper, ExamSummary } from '../../../services';
import { dayOf, daysUntil, marksProgress, stagesOf } from './exam-view';

interface Props {
  summary: ExamSummary;
  isAdmin: boolean;
  onEnter: (paper: ExamPaper) => void;
}

const headline = ({ exam, papers }: ExamSummary) => {
  const { missing } = marksProgress(papers);
  if (exam.status === 'PUBLISHED') return 'Results are with families';
  if (!papers.length) return 'Add papers to make the date sheet';
  const days = daysUntil(exam.startDate);
  if (days > 0) return days === 1 ? 'Starts tomorrow' : `Starts in ${days} days`;
  if (exam.status === 'ONGOING') return 'Exam days are on now';
  if (missing.length) return `${missing.length} ${missing.length === 1 ? 'paper still needs' : 'papers still need'} marks`;
  return 'All marks are in';
};

export const ExamStages: React.FC<Props> = ({ summary, isAdmin, onEnter }) => {
  const [asking, setAsking] = useState(false);
  const publish = usePublishResults();
  const { exam, papers } = summary;
  const published = exam.status === 'PUBLISHED';
  const over = dayOf(exam.endDate) < todayInIndia();
  const { missing, marksIn } = marksProgress(papers);
  const next = missing.find((p) => p.canEnter && dayOf(p.examDate) <= todayInIndia());

  const send = () =>
    publish.mutate(
      { examId: exam.id, published: !published },
      {
        onSuccess: () => {
          setAsking(false);
          toast.ok(published ? 'Families can no longer see these results' : 'Results published');
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );

  return (
    <section className="on-deep rounded-3xl bg-deep px-5 py-5 text-on-deep sm:px-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-deep-quiet">{[exam.name, exam.term].filter(Boolean).join(', ')}</p>
          <h2 className="mt-0.5 text-[22px] leading-tight font-bold tracking-[-0.02em] sm:text-[25px]">{headline(summary)}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {next && !published && (
            <Button variant={isAdmin && over ? 'deep' : 'accent'} onClick={() => onEnter(next)}>
              <PencilLine aria-hidden /> Enter {isAdmin ? 'marks' : `${next.className} marks`}
            </Button>
          )}
          {isAdmin && over && (published || marksIn > 0) && (
            <Button variant={published ? 'deep' : 'accent'} onClick={() => setAsking(true)}>
              {published ? <Undo2 aria-hidden /> : <Send aria-hidden />}
              {published ? 'Take back' : 'Publish results'}
            </Button>
          )}
        </div>
      </div>
      <Path label={`Stages of ${exam.name}`} steps={stagesOf(summary)} onDeep />

      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title={published ? `Take back ${exam.name}?` : `Publish ${exam.name}?`}
        footer={
          <>
            <Button variant="plain" onClick={() => setAsking(false)}>Cancel</Button>
            <Button onClick={send} busy={publish.isPending}>{published ? 'Take back' : 'Publish'}</Button>
          </>
        }
      >
        {published ? (
          <p className="text-sm">Students and parents will stop seeing these results until you publish them again. Teachers can change marks in the meantime.</p>
        ) : (
          <>
            <p className="text-sm">Students and parents will see their marks, grades and report cards. Teachers can no longer change them.</p>
            {missing.length > 0 && (
              <div className="mt-3 rounded-2xl bg-risk-soft px-4 py-3 text-sm">
                <b className="text-risk">{missing.length} {missing.length === 1 ? 'paper is' : 'papers are'} missing marks</b>
                <ul className="mt-1 text-xs">
                  {missing.slice(0, 6).map((p) => (
                    <li key={p.id}>{p.className}, {p.subjectName}: {p.marksIn} of {p.students} in</li>
                  ))}
                  {missing.length > 6 && <li>and {missing.length - 6} more</li>}
                </ul>
              </div>
            )}
          </>
        )}
      </Dialog>
    </section>
  );
};
