/**
 * @file TeacherPage.tsx
 * @description One teacher: who they are, their week, what they teach and how those classes did.
 */
import React from 'react';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { longDate } from '../components/features/students/format';
import { TeacherWeek } from '../components/features/teachers';
import { Bars, Head, IconDot, Key } from '../components/show';
import { Avatar, Empty, ErrorNote, Loading, Panel, Pill } from '../components/ui';
import { useTeacher, useTimetable } from '../hooks';
import { HUES, subjectLook } from '../lib/tones';
import { uploadService } from '../services';
import type { TeacherProfile } from '../types';

const placeOf = (t: { className: string; section: string }) => `${t.className.replace(/^Class /, '')} ${t.section}`;

const Profile: React.FC<{ teacher: TeacherProfile }> = ({ teacher: t }) => {
  const facts: [string, string | number][] = [
    ['lessons a week', t.lessonsAWeek],
    ['students', t.students],
    ['homework set', t.homework],
  ];
  const details: [string, string | null][] = [
    ['Employee number', t.employeeId],
    ['Qualification', t.qualification],
    ['Joined', longDate(t.joiningDate)],
    ['Last signed in', t.lastLoginAt && longDate(t.lastLoginAt)],
    ['Address', t.address],
  ];
  return (
    <div className="grid grid-cols-1 gap-4 md:max-xl:grid-cols-2">
      <section className="on-deep rounded-3xl bg-deep px-5 py-6 text-center text-on-deep">
        <Avatar name={t.name} src={uploadService.getFileUrl(t.avatarUrl)} size={92} className="mx-auto" />
        <h2 className="mt-3.5 text-[22px] leading-tight font-bold tracking-[-0.02em]">{t.name}</h2>
        <p className="mt-1 text-sm text-deep-quiet">{t.designation ?? 'Teacher'}</p>
        {t.status !== 'ACTIVE' && (
          <Pill tone="accent" className="mt-2">
            {t.status === 'SUSPENDED' ? 'Suspended' : 'Inactive'}
          </Pill>
        )}
        <dl className="mt-5 grid grid-cols-3 gap-2">
          {facts.map(([name, value]) => (
            <div key={name} className="flex flex-col-reverse justify-end rounded-2xl bg-deep-raised px-1.5 py-2.5">
              <dt className="text-xs leading-tight text-deep-quiet">{name}</dt>
              <dd className="text-lg font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Panel>
        <Head title="Contact" />
        <div className="grid gap-2.5 text-sm">
          {t.phone && (
            <a href={`tel:${t.phone}`} className="flex items-center gap-3 hover:underline">
              <IconDot icon={Phone} tone="second" size={34} />
              {t.phone}
            </a>
          )}
          <a href={`mailto:${t.email}`} className="flex min-w-0 items-center gap-3 hover:underline">
            <IconDot icon={Mail} tone="second" size={34} />
            <span className="truncate">{t.email}</span>
          </a>
        </div>
        <dl className="mt-4 grid gap-2.5 border-t border-border pt-4 text-sm">
          {details
            .filter(([, value]) => value)
            .map(([name, value]) => (
              <div key={name} className="flex justify-between gap-4">
                <dt className="shrink-0 text-muted">{name}</dt>
                <dd className="text-right font-semibold text-heading">{value}</dd>
              </div>
            ))}
        </dl>
      </Panel>
    </div>
  );
};

const Results: React.FC<{ teacher: TeacherProfile }> = ({ teacher: t }) => {
  const marked = t.teaching.filter((x) => x.average !== null);
  const waiting = t.teaching.filter((x) => x.average === null);
  const subjects = new Set(t.teaching.map((x) => x.subject)).size;
  return (
    <Panel>
      <Head title="Class results" note={t.exam && `${t.exam}, average`} />
      {marked.length === 0 ? (
        <Empty title="No marks yet">Averages appear once marks are entered for an exam this year.</Empty>
      ) : (
        <>
          <Bars
            label={`Average marks in ${t.exam}`}
            data={marked.map((x) => ({ x: subjects > 1 ? `${placeOf(x)}, ${x.subject.slice(0, 4)}` : placeOf(x), average: x.average }))}
            series={[{ key: 'average', name: 'Average', tone: subjects > 1 ? 'deep' : subjectLook(marked[0].subject).tone }]}
            unit="%"
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            height={210}
          />
          {waiting.length > 0 && (
            <p className="mt-2 text-xs text-muted">Marks are not in yet for {waiting.map(placeOf).join(', ')}.</p>
          )}
        </>
      )}
    </Panel>
  );
};

export const TeacherPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data: teacher, error, refetch } = useTeacher(id);
  const week = useTimetable({ teacherId: id });

  const back = (
    <Link to="/teachers" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-link hover:underline">
      <ArrowLeft className="size-4" aria-hidden />
      All teachers
    </Link>
  );
  if (error) {
    return (
      <div className="grid grid-cols-1 gap-4">
        {back}
        <ErrorNote error={error} what="this teacher" onRetry={() => void refetch()} />
      </div>
    );
  }
  if (!teacher) {
    return (
      <Panel>
        <Loading rows={9} />
      </Panel>
    );
  }

  const sections = [...new Map(teacher.teaching.map((t) => [t.sectionId, placeOf(t)]))];
  const toneOf = (sectionId: string) => HUES[Math.max(0, sections.findIndex(([s]) => s === sectionId)) % HUES.length];

  return (
    <div className="grid grid-cols-1 gap-4">
      {back}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <Profile teacher={teacher} />
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Panel>
            <Head
              title="Their week"
              action={
                sections.length > 0 && <Key className="" items={sections.map(([sectionId, name]) => ({ name: `Class ${name}`, tone: toneOf(sectionId) }))} />
              }
            />
            {week.error ? (
              <ErrorNote error={week.error} what="the timetable" onRetry={() => void week.refetch()} />
            ) : !week.data ? (
              <Loading rows={6} />
            ) : teacher.lessonsAWeek === 0 ? (
              <Empty
                title="No lessons yet"
                action={
                  <Link to="/timetable" className="text-sm font-bold text-link hover:underline">
                    Open the timetable
                  </Link>
                }
              />
            ) : (
              <TeacherWeek week={week.data} toneOf={toneOf} />
            )}
          </Panel>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Panel>
              <Head title="Classes and subjects" />
              {teacher.teaching.length === 0 ? (
                <Empty title="No classes yet">Give lessons to this teacher in the timetable.</Empty>
              ) : (
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {teacher.teaching.map((t) => {
                    const look = subjectLook(t.subject);
                    return (
                      <li key={`${t.sectionId}:${t.subjectId}`} className="contents">
                        <Link
                          to={`/academics?section=${t.sectionId}`}
                          data-tone={look.tone}
                          className="flex items-center gap-3 rounded-2xl bg-tone-soft p-3 text-tone-ink transition duration-200 hover:-translate-y-0.5"
                        >
                          <IconDot icon={look.icon} tone={look.tone} size={36} square />
                          <span className="min-w-0">
                            <b className="block">Class {placeOf(t)}</b>
                            <span className="block truncate text-xs">{t.subject}</span>
                            <span className="block text-xs">{t.students} students</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
            <Results teacher={teacher} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeacherPage;
