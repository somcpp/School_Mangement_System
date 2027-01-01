/**
 * @file StudentsPage.tsx
 * @description Every student this person may see, with the ones who need help beside the list.
 * The server does the searching, filtering and paging.
 */
import React, { useState } from 'react';
import { CalendarCheck, Layers, TriangleAlert, UserPlus, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Pick, SearchBox } from '../components/common/SearchBox';
import { AdmitDialog, StudentDrawer, StudentsSide, StudentTable } from '../components/features/students';
import { Columns, Head, Stat, Stats } from '../components/show';
import { Button, Empty, ErrorNote, Loading, Pager, Panel } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useMyClasses, useSettled, useStudentPage, useStudentsSummary } from '../hooks';
import { cn } from '../lib/utils';

const PAGE_SIZE = 12;

const Students: React.FC<{ find: string }> = ({ find }) => {
  const isAdmin = useAuth().user?.role === 'SCHOOL_ADMIN';
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(find);
  const [page, setPage] = useState(1);
  const [newest, setNewest] = useState(false);
  const [admitting, setAdmitting] = useState(params.has('new'));
  const [openId, setOpenId] = useState<string | null>(null);
  const [foundClosed, setFoundClosed] = useState(false);

  const classId = params.get('class') ?? '';
  const sectionId = params.get('section') ?? '';
  const low = params.get('low') === '1';
  const search = useSettled(text.trim());

  const classes = useMyClasses().data ?? [];
  const summaryQuery = useStudentsSummary();
  const summary = summaryQuery.data;
  const list = useStudentPage({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    classId: classId || undefined,
    sectionId: sectionId || undefined,
    low: low || undefined,
    sort: newest ? 'newest' : 'name',
  });

  // ?find=<admission number> comes from the search in the top bar and opens that student
  const found = find && !foundClosed ? list.data?.rows.find((s) => s.admissionNo === find)?.id : undefined;
  const needed = summary?.needed ?? 75;
  const filtered = Boolean(search || classId || sectionId || low);

  const filter = (next: { class?: string; section?: string; low?: string }) => {
    setPage(1);
    setParams(
      Object.entries({ class: classId, section: sectionId, low: low ? '1' : '', ...next }).filter(([, value]) => value),
      { replace: true }
    );
  };
  const clear = () => {
    setText('');
    filter({ class: '', section: '', low: '' });
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      {summary && (
        <Stats>
          <Stat main label={isAdmin ? 'Students' : 'Students I teach'} value={summary.total} icon={Users} />
          <Stat label="Average attendance" value={summary.attendance === null ? 'None yet' : `${summary.attendance}%`} icon={CalendarCheck} tone="second" />
          <Stat label={`Below ${needed}%`} value={summary.low} note="need help" icon={TriangleAlert} tone={summary.low ? 'risk' : 'ok'} to="/students?low=1" />
          <Stat label="Classes" value={summary.classes.length} icon={Layers} tone="second" to="/academics" />
        </Stats>
      )}

      <Columns
        wide
        side={
          summaryQuery.error ? (
            <ErrorNote error={summaryQuery.error} what="the totals" onRetry={() => void summaryQuery.refetch()} />
          ) : summary ? (
            <StudentsSide summary={summary} classId={classId} onClass={(id) => filter({ class: id, section: '' })} onOpen={setOpenId} />
          ) : (
            <Panel>
              <Loading rows={6} />
            </Panel>
          )
        }
      >
        <Panel>
          <Head
            title={low ? `Below ${needed}% attendance` : 'All students'}
            action={
              isAdmin && (
                <Button size="sm" onClick={() => setAdmitting(true)}>
                  <UserPlus aria-hidden />
                  Admit a student
                </Button>
              )
            }
          />
          <div className="mb-3.5 flex flex-wrap items-center gap-2">
            <SearchBox
              label="Search students"
              placeholder="Name or number"
              value={text}
              onChange={(value) => {
                setText(value);
                setPage(1);
              }}
            />
            <Pick
              label="Class"
              value={sectionId ? `section:${sectionId}` : classId}
              onChange={(value) =>
                value.startsWith('section:') ? filter({ class: '', section: value.slice(8) }) : filter({ class: value, section: '' })
              }
              options={[
                { value: '', label: 'All classes' },
                ...classes.flatMap((c) => [
                  { value: c.id, label: c.name },
                  ...c.sections.map((s) => ({ value: `section:${s.id}`, label: `${c.name}, ${s.name}` })),
                ]),
              ]}
            />
            <Pick
              label="Order"
              value={newest ? 'newest' : 'name'}
              onChange={(value) => {
                setNewest(value === 'newest');
                setPage(1);
              }}
              options={[
                { value: 'name', label: 'By name' },
                { value: 'newest', label: 'Newest first' },
              ]}
            />
            <Button size="sm" variant={low ? 'primary' : 'plain'} aria-pressed={low} className="h-9" onClick={() => filter({ low: low ? '' : '1' })}>
              Below {needed}%
            </Button>
            {filtered && (
              <Button size="sm" variant="quiet" className="h-9" onClick={clear}>
                Clear
              </Button>
            )}
          </div>

          {list.error ? (
            <ErrorNote error={list.error} what="the students" onRetry={() => void list.refetch()} />
          ) : !list.data ? (
            <Loading rows={10} />
          ) : list.data.total === 0 ? (
            filtered ? (
              <Empty title="Nobody matches" action={<Button variant="second" onClick={clear}>Show everyone</Button>}>
                Try part of a name, an admission number or another class.
              </Empty>
            ) : (
              <Empty title="No students yet">{isAdmin ? 'Admit the first one to start.' : 'Students appear here once you are given a class.'}</Empty>
            )
          ) : (
            <div className={cn('transition-opacity', list.isPlaceholderData && 'opacity-60')}>
              <StudentTable rows={list.data.rows} needed={needed} fees={isAdmin} onOpen={setOpenId} />
              <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />
            </div>
          )}
        </Panel>
      </Columns>

      <StudentDrawer
        id={openId ?? found ?? null}
        onClose={() => {
          setOpenId(null);
          setFoundClosed(true);
        }}
      />
      {isAdmin && <AdmitDialog open={admitting} onClose={() => setAdmitting(false)} onAdmitted={setOpenId} />}
    </div>
  );
};

/** A new search from the top bar starts the page afresh. */
export const StudentsPage: React.FC = () => {
  const find = useSearchParams()[0].get('find') ?? '';
  const [started, setStarted] = useState(find);
  if (find && find !== started) setStarted(find);
  return <Students key={started} find={started} />;
};

export default StudentsPage;
