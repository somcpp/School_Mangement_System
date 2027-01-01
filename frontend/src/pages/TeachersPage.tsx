/**
 * @file TeachersPage.tsx
 * @description The teaching staff: how the lessons are shared, and a card for each person.
 */
import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { SearchBox } from '../components/common/SearchBox';
import { AddTeacherDialog, TeacherCard, TeachersOverview } from '../components/features/teachers';
import { Head } from '../components/show';
import { Button, Empty, ErrorNote, Loading, Panel } from '../components/ui';
import { useTeachers } from '../hooks';

export const TeachersPage: React.FC = () => {
  const find = useSearchParams()[0].get('find');
  const [text, setText] = useState('');
  const [subject, setSubject] = useState('');
  const [adding, setAdding] = useState(false);
  const { data: teachers, error, refetch } = useTeachers();

  if (error) return <ErrorNote error={error} what="the teachers" onRetry={() => void refetch()} />;
  if (!teachers) {
    return (
      <Panel>
        <Loading rows={9} />
      </Panel>
    );
  }

  // ?find=<employee number> comes from the search in the top bar
  const found = find && teachers.find((t) => t.employeeId === find);
  if (found) return <Navigate to={`/teachers/${found.id}`} replace />;

  const typed = text.trim().toLowerCase();
  const shown = teachers.filter(
    (t) => `${t.name} ${t.employeeId}`.toLowerCase().includes(typed) && (!subject || t.assigned.some((a) => a.subject === subject))
  );
  const add = (
    <Button onClick={() => setAdding(true)} size="sm" className="h-9">
      <UserPlus aria-hidden />
      Add a teacher
    </Button>
  );

  return (
    <div className="grid grid-cols-1 gap-4">
      {teachers.length === 0 ? (
        <Panel>
          <Empty title="No teachers yet" action={add}>
            Add the first one, then give them lessons in the timetable.
          </Empty>
        </Panel>
      ) : (
        <>
          <TeachersOverview teachers={teachers} subject={subject} onSubject={setSubject} />
          <section>
            <Head
              title={subject ? `${subject} teachers` : 'All teachers'}
              className="mt-2"
              action={
                <span className="flex flex-wrap items-center gap-2 [&_input]:bg-surface">
                  <SearchBox label="Search teachers" placeholder="Name or number" value={text} onChange={setText} />
                  {subject && (
                    <Button size="sm" variant="quiet" className="h-9" onClick={() => setSubject('')}>
                      Show all
                    </Button>
                  )}
                  {add}
                </span>
              }
            />
            {shown.length === 0 ? (
              <Panel>
                <Empty title="Nobody matches">Try part of a name, or another subject.</Empty>
              </Panel>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {shown.map((t) => (
                  <TeacherCard key={t.id} teacher={t} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      <AddTeacherDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
};

export default TeachersPage;
