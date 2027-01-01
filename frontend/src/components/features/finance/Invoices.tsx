/** The school's invoices, late ones first, with the server's own search, filter and pages. */
import React, { useDeferredValue, useState } from 'react';
import { Search } from 'lucide-react';
import { useInvoices } from '../../../hooks';
import { dayMonth, daysUntil } from '../../../lib/dates';
import { rupees } from '../../../lib/money';
import type { FeeInvoice, InvoiceState } from '../../../types';
import { Empty, ErrorNote, Loading, Pager, Pill, Table, Tabs, type Column } from '../../ui';
import { standing } from './words';

const PAGE_SIZE = 12;

const COLUMNS: Column<FeeInvoice>[] = [
  {
    key: 'student',
    header: 'Student',
    cell: (i) => (
      <>
        <b className="block text-heading">{i.studentName}</b>
        <span className="text-xs text-muted">{i.class ? `${i.class} ${i.section ?? ''}` : i.admissionNo}</span>
      </>
    ),
  },
  { key: 'fee', header: 'Fee', wideOnly: true, cell: (i) => i.feeType },
  { key: 'due', header: 'Due', wideOnly: true, cell: (i) => dayMonth(i.dueDate) },
  {
    key: 'left',
    header: 'Left to pay',
    right: true,
    cell: (i) => (i.balanceAmount > 0 ? <b>{rupees(i.balanceAmount)}</b> : <span className="text-muted">{rupees(i.totalAmount)}</span>),
  },
  {
    key: 'state',
    header: 'Status',
    cell: (i) => {
      const { text, tone } = standing(i);
      const late = -daysUntil(i.dueDate);
      return <Pill tone={tone}>{i.overdue ? `${late} ${late === 1 ? 'day' : 'days'} late` : text}</Pill>;
    },
  },
];

const EMPTY: Record<InvoiceState | 'ALL', string> = {
  OVERDUE: 'Nobody is late',
  OPEN: 'Nothing is waiting to be paid',
  PAID: 'Nothing paid yet',
  ALL: 'No invoices',
};

export const Invoices: React.FC<{ yearId?: string; onOpen: (invoice: FeeInvoice) => void }> = ({ yearId, onOpen }) => {
  const [state, setState] = useState<InvoiceState | 'ALL'>('OVERDUE');
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const search = useDeferredValue(text.trim());
  const query = useInvoices({
    page,
    pageSize: PAGE_SIZE,
    academicYearId: yearId,
    state: state === 'ALL' ? undefined : state,
    search: search || undefined,
  });

  return (
    <>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Invoices to show"
          value={state}
          onChange={(next) => {
            setState(next);
            setPage(1);
          }}
          options={[
            { value: 'OVERDUE', label: 'Overdue' },
            { value: 'OPEN', label: 'Not due yet' },
            { value: 'PAID', label: 'Paid' },
            { value: 'ALL', label: 'All' },
          ]}
        />
        <label className="relative w-full sm:w-60">
          <span className="sr-only">Search by student, admission number or invoice</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            placeholder="Student or invoice"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full rounded-lg bg-surface-raised pr-3 pl-9 text-sm"
          />
        </label>
      </div>
      {query.isError ? (
        <ErrorNote error={query.error} what="the invoices" onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Loading rows={8} />
      ) : query.data.invoices.length === 0 ? (
        <Empty title={search ? `Nothing found for "${search}"` : EMPTY[state]}>
          {search ? 'Try another name, or look in All.' : undefined}
        </Empty>
      ) : (
        <div className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
          <Table label="Invoices" columns={COLUMNS} rows={query.data.invoices} rowKey={(i) => i.id} onRowClick={onOpen} />
          <Pager page={page} pageSize={PAGE_SIZE} total={query.data.total} onPage={setPage} />
        </div>
      )}
    </>
  );
};
