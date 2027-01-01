/**
 * @file StudentSubjectsPage.tsx
 * @description /my-subjects. Every subject as a door to its page, with what it needs from the
 * student, and how the subjects compare.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSubjectHub } from '../hooks';
import type { StudyNote } from '../types';
import { clock } from '../lib/schoolDay';
import { subjectLook } from '../lib/tones';
import { Columns, Head, Hero, HeroFact, MeterRow, useNow } from '../components/show';
import { Button, Empty, ErrorNote, Loading, PageHeader, Panel } from '../components/ui';
import { NoteDrawer, NoteTiles, dueLabel, sortHomework, toHomework } from '../components/features/homework';
import { SubjectCard, nextLesson, testsOf } from '../components/features/subjects';

export const StudentSubjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const now = useNow();
  const hub = useSubjectHub();
  const [note, setNote] = useState<StudyNote | null>(null);

  if (hub.isLoading) return <Panel><Loading rows={9} /></Panel>;
  if (hub.subjects.isError) {
    return <ErrorNote error={hub.subjects.error} what="your subjects" onRetry={() => void hub.subjects.refetch()} />;
  }
  const subjects = hub.subjects.data?.subjects ?? [];
  const enrollment = hub.subjects.data?.enrollment;
  if (!enrollment || !subjects.length) {
    return (
      <Panel>
        <Empty title={enrollment ? 'Your class has no subjects yet' : 'You are not in a class yet'}>They appear here when the school sets up your class.</Empty>
      </Panel>
    );
  }

  const homework = hub.homework.map((a) => toHomework(a));
  const { open } = sortHomework(homework);
  const due = open.find((h) => h.status === 'PENDING') ?? open[0];
  const next = nextLesson(hub.week, now);
  const latest = subjects
    .map((s) => ({ name: s.name, result: testsOf(s, hub.tests).results.at(-1) }))
    .flatMap(({ name, result }) => (result ? [{ name, ...result }] : []))
    .sort((a, b) => b.percentage - a.percentage);
  const exam = latest[0]?.exam.name;

  return (
    <>
      <PageHeader>
        {enrollment.className} {enrollment.sectionName}, {subjects.length} subjects
      </PageHeader>
      <Columns
        side={
          <>
            {latest.length > 0 && (
              <Panel>
                <Head title={latest.every((r) => r.exam.name === exam) ? exam : 'Latest tests'} />
                <div className="grid gap-3">
                  {latest.map((r) => (
                    <MeterRow key={r.name} label={r.name} value={r.percentage} tone={subjectLook(r.name).tone} />
                  ))}
                </div>
              </Panel>
            )}
            {hub.notes.length > 0 && (
              <Panel>
                <Head title="Newest notes" />
                <NoteTiles notes={hub.notes.slice(0, 4)} by="subject" preview={false} onOpen={setNote} />
              </Panel>
            )}
          </>
        }
      >
        <Hero
          kicker={due ? `${due.subjectName}, ${dueLabel(due).toLowerCase()}` : 'No homework to do'}
          title={due ? due.title : 'You are up to date'}
          actions={
            due && (
              <>
                <Button variant="accent" onClick={() => navigate(`/my-subjects/${due.subjectId}?tab=homework&open=${due.id}`)}>
                  Open and hand in
                </Button>
                {open.length > 1 && (
                  <Button variant="deep" onClick={() => navigate('/homework')}>
                    All {open.length} to do
                  </Button>
                )}
              </>
            )
          }
          aside={
            next && (
              <HeroFact
                label={next.on ? 'On now' : `${next.when} at ${clock(next.entry.startTime)}`}
                value={next.entry.subject?.name ?? 'Lesson'}
                note={next.entry.roomNumber ?? undefined}
              />
            )
          }
        />
        {hub.failed.map((f) => (
          <ErrorNote key={f.what} error={f.error} what={f.what} onRetry={f.retry} />
        ))}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => (
            <SubjectCard
              key={s.id}
              subject={s}
              homework={homework.filter((h) => h.subjectId === s.id)}
              notes={hub.notes.filter((n) => n.subjectId === s.id)}
              next={nextLesson(hub.week.filter((e) => e.subjectId === s.id), now)}
              tests={testsOf(s, hub.tests)}
            />
          ))}
        </div>
      </Columns>
      <NoteDrawer note={note} onClose={() => setNote(null)} />
    </>
  );
};

export default StudentSubjectsPage;
