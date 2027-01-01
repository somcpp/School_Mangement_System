/** Every school, with search, status and pages from the server. */
import React, { useDeferredValue, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { usePlatformOverview, useSchoolList } from '../../../hooks';
import type { SchoolState } from '../../../services';
import { Empty, Button, ErrorNote, Loading, Pager, Panel, Tabs } from '../../ui';
import { NewSchoolDialog } from './NewSchoolDialog';
import { SchoolDrawer } from './SchoolDrawer';
import { SchoolTable } from './SchoolTable';

const PAGE_SIZE = 12;

export const PlatformSchools: React.FC = () => {
  const counts = usePlatformOverview().data?.stats;
  const [status, setStatus] = useState<SchoolState | 'ALL'>('ALL');
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const search = useDeferredValue(text.trim());
  const query = useSchoolList({ page, pageSize: PAGE_SIZE, search: search || undefined, status: status === 'ALL' ? undefined : status });
  const named = (name: string, count?: number) => (count === undefined ? name : `${name}, ${count}`);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs
          label="Schools to show"
          value={status}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: named('All', counts?.schools) },
            { value: 'ACTIVE', label: named('Active', counts?.active) },
            { value: 'TRIAL', label: named('On a trial', counts?.trial) },
            { value: 'SUSPENDED', label: named('Suspended', counts?.suspended) },
          ]}
          className="bg-surface"
        />
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search schools</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            placeholder="Name, code or email"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full rounded-lg bg-surface pr-3 pl-9 text-sm"
          />
        </label>
        <Button className="sm:ml-auto" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          Add school
        </Button>
      </div>
      <Panel>
        {query.isError ? (
          <ErrorNote error={query.error} what="the schools" onRetry={() => void query.refetch()} />
        ) : !query.data ? (
          <Loading rows={8} />
        ) : query.data.schools.length === 0 ? (
          <Empty title={search || status !== 'ALL' ? 'No school matches' : 'No schools yet'} />
        ) : (
          <>
            <SchoolTable schools={query.data.schools} onOpen={setOpen} />
            <Pager page={page} pageSize={PAGE_SIZE} total={query.data.total} onPage={setPage} />
          </>
        )}
      </Panel>
      {open && <SchoolDrawer id={open} onClose={() => setOpen(null)} />}
      {adding && <NewSchoolDialog onClose={() => setAdding(false)} />}
    </>
  );
};
