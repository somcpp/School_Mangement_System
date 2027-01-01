/**
 * @file SubjectClassroomPage.tsx
 * @description /my-subjects/:subjectId. Everything about one subject for a student: homework,
 * notes, tests and lessons. ?tab= opens a tab and ?open= a piece of homework.
 */
import React, { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useSubjectHub } from '../hooks';
import type { StudyNote } from '../types';
import { Columns, Head, useNow } from '../components/show';
import { Empty, ErrorNote, Loading, Panel, Tabs } from '../components/ui';
import { HomeworkChain, HomeworkDrawer, NoteDrawer, NoteTiles, sortHomework, toHomework } from '../components/features/homework';
import { LessonsTab, Overview, SoFar, SubjectHero, SubjectSwitch, Teacher, TestsTab, nextLesson, tabFrom, testsOf, type SubjectTab } from '../components/features/subjects';

export const SubjectClassroomPage: React.FC = () => {
  const { subjectId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [note, setNote] = useState<StudyNote | null>(null);
  const now = useNow();
  const hub = useSubjectHub();

  const tab = tabFrom(params.get('tab'));
  const change = (key: 'tab' | 'open', value?: string) =>
    setParams((old) => {
      const next = new URLSearchParams(old);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: key === 'tab' || !value });
  const setTab = (value: SubjectTab) => change('tab', value === 'overview' ? undefined : value);

  if (hub.isLoading) return <Panel><Loading rows={9} /></Panel>;
  if (hub.subjects.isError) {
    return <ErrorNote error={hub.subjects.error} what="this subject" onRetry={() => void hub.subjects.refetch()} />;
  }

  const subjects = hub.subjects.data?.subjects ?? [];
  const enrollment = hub.subjects.data?.enrollment;
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject || !enrollment) {
    return (
      <>
        {subjects.length > 0 && <SubjectSwitch subjects={subjects} current="" search="" />}
        <Panel>
          <Empty title="This subject is not one of yours">{subjects.length ? 'Choose one of your subjects above.' : 'Your subjects appear when the school sets up your class.'}</Empty>
        </Panel>
      </>
    );
  }

  const homework = hub.homework.filter((a) => a.subjectId === subject.id).map((a) => toHomework(a));
  const { open, waiting, marked } = sortHomework(homework);
  const notes = hub.notes.filter((n) => n.subjectId === subject.id);
  const tests = testsOf(subject, hub.tests);
  const lessons = hub.week.filter((e) => e.subjectId === subject.id);
  const next = nextLesson(lessons, now);
  const openPiece = (id: string) => change('open', id);
  const counted = (name: string, count: number) => (count ? `${name} ${count}` : name);

  return (
    <>
      <SubjectSwitch subjects={subjects} current={subject.id} search={tab === 'overview' ? '' : `?tab=${tab}`} />
      <div className="grid gap-4">
        <SubjectHero subject={subject} className={`${enrollment.className} ${enrollment.sectionName}`} next={next} open={open} onOpen={openPiece} />
        {hub.failed.map((f) => (
          <ErrorNote key={f.what} error={f.error} what={f.what} onRetry={f.retry} />
        ))}
        <Tabs
          label={`${subject.name} pages`}
          value={tab}
          onChange={setTab}
          className="justify-self-start bg-surface"
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'homework', label: counted('Homework', open.length) },
            { value: 'notes', label: counted('Notes', notes.length) },
            { value: 'tests', label: 'Tests' },
            { value: 'lessons', label: 'Lessons' },
          ]}
        />
        {tab === 'overview' && (
          <Overview {...{ subject, homework, notes, tests, lessons, next }} onTab={setTab} onHomework={openPiece} onNote={setNote} />
        )}
        {tab === 'homework' &&
          (homework.length === 0 ? (
            <Panel><Empty title={`No ${subject.name} homework yet`}>It appears here as soon as it is set.</Empty></Panel>
          ) : (
            <Columns side={<><SoFar homework={homework} subject={subject.name} /><Teacher subject={subject} /></>}>
              {[
              { title: 'To do', items: open },
              { title: 'Waiting for marks', items: waiting },
              { title: 'Marked', items: marked },
            ].map(
              ({ title, items }) =>
                items.length > 0 && (
                  <Panel key={title}>
                    <Head title={title} note={`${items.length}`} />
                    <HomeworkChain label={title} items={items} subject={false} canHandIn onOpen={openPiece} />
                  </Panel>
                )
            )}
            </Columns>
          ))}
        {tab === 'notes' &&
          (notes.length ? (
            <Columns side={<Teacher subject={subject} />}>
              <NoteTiles notes={notes} preview="full" onOpen={setNote} className="sm:grid-cols-2" />
            </Columns>
          ) : (
            <Panel><Empty title={`No ${subject.name} notes yet`}>Notes and links from your teacher appear here.</Empty></Panel>
          ))}
        {tab === 'tests' && <TestsTab tests={tests} subject={subject.name} />}
        {tab === 'lessons' && <LessonsTab week={hub.week} subject={subject} today={now.day} />}
      </div>
      <HomeworkDrawer item={homework.find((h) => h.id === params.get('open'))} canHandIn onClose={() => change('open')} />
      <NoteDrawer note={note} onClose={() => setNote(null)} />
    </>
  );
};

export default SubjectClassroomPage;
