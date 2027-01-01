/**
 * @file AcademicsPage.tsx
 * @description Classes for an admin, My classes for a teacher: pick a section and see all of it.
 */
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SectionPicker, SectionRoster, SectionSubjects, SectionToday, SectionTop } from '../components/features/academics';
import { shortDate } from '../components/features/students/format';
import { StudentDrawer } from '../components/features/students';
import { Head, Trend } from '../components/show';
import { Button, Empty, ErrorNote, Loading, Panel, toast } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useMyClasses, useSectionOverview, useStarterPack } from '../hooks';
import { cn } from '../lib/utils';
import type { ClassItem } from '../types';

const NoClasses: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const starter = useStarterPack();
  return (
    <Panel>
      <Empty
        title="No classes yet"
        action={
          isAdmin && (
            <Button
              busy={starter.isPending}
              onClick={() =>
                starter.mutate(undefined, {
                  onSuccess: () => toast.ok('Classes 1 to 10 were added'),
                  onError: (error) => toast.error(error, 'The classes were not added.'),
                })
              }
            >
              Add classes 1 to 10 and the main subjects
            </Button>
          )
        }
      >
        {isAdmin ? 'Start with the usual classes, each with sections A and B.' : 'Your classes appear here once the school gives you lessons.'}
      </Empty>
    </Panel>
  );
};

const Section: React.FC<{ id: string; classes: ClassItem[]; isTeacher: boolean }> = ({ id, classes, isTeacher }) => {
  const { data: section, error, refetch } = useSectionOverview(id);
  const [studentId, setStudentId] = useState<string | null>(null);

  if (error) return <ErrorNote error={error} what="this class" onRetry={() => void refetch()} />;
  if (!section) {
    return (
      <Panel>
        <Loading rows={9} />
      </Panel>
    );
  }
  const mine = isTeacher ? (classes.find((c) => c.id === section.classId)?.classSubjects?.map((cs) => cs.subject.id) ?? []) : [];
  const days = section.attendance.days.filter((d) => d.rate !== null);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <SectionTop section={section} isTeacher={isTeacher} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <SectionSubjects section={section} mine={mine} canOpenTeachers={!isTeacher} />
          <SectionRoster key={id} section={section} onOpen={setStudentId} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 md:max-lg:grid-cols-2">
          <SectionToday sectionId={id} />
          <Panel>
            <Head title="Attendance" note={days.length > 1 ? `Last ${days.length} school days` : undefined} />
            {days.length < 2 ? (
              <p className="text-sm text-muted">A chart appears after two school days of attendance.</p>
            ) : (
              <Trend
                label="Attendance on the last school days"
                data={days.map((d) => ({ x: shortDate(d.date), rate: d.rate }))}
                series={[{ key: 'rate', name: 'In school', tone: 'accent' }]}
                unit="%"
                domain={[50, 100]}
                ticks={[50, 75, 100]}
                mark={{ value: section.attendance.needed, name: `${section.attendance.needed}% needed` }}
                height={170}
              />
            )}
          </Panel>
        </div>
      </div>
      <StudentDrawer id={studentId} onClose={() => setStudentId(null)} />
    </div>
  );
};

export const AcademicsPage: React.FC = () => {
  const { user } = useAuth();
  const isTeacher = user?.role === 'TEACHER';
  const [params, setParams] = useSearchParams();
  const { data: classes, error, refetch } = useMyClasses();

  if (error) return <ErrorNote error={error} what="the classes" onRetry={() => void refetch()} />;
  if (!classes) {
    return (
      <Panel>
        <Loading rows={9} />
      </Panel>
    );
  }
  const sections = classes.flatMap((c) => c.sections);
  if (!sections.length) return <NoClasses isAdmin={user?.role === 'SCHOOL_ADMIN'} />;

  const asked = params.get('section');
  const across = sections.length <= 6;
  const selected = sections.find((s) => s.id === asked)?.id ?? sections[0].id;

  return (
    <div className={cn('grid grid-cols-1 items-start gap-4', !across && 'xl:grid-cols-[228px_minmax(0,1fr)]')}>
      <Panel className="min-w-0">
        <Head title={isTeacher ? 'My classes' : 'All classes'} note={sections.length === 1 ? '1 section' : `${sections.length} sections`} />
        <SectionPicker across={across} classes={classes} selected={selected} onPick={(id) => setParams({ section: id }, { replace: true })} />
      </Panel>
      <Section id={selected} classes={classes} isTeacher={isTeacher} />
    </div>
  );
};

export default AcademicsPage;
