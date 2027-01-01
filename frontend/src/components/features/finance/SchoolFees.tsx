/**
 * @file SchoolFees.tsx
 * @description The school office's fees: what is collected, who is late, and the fee plans.
 */
import React, { useState } from 'react';
import { CircleAlert, CircleCheck, Clock, Plus, ReceiptText } from 'lucide-react';
import { useAcademicYears, useFeeOverview } from '../../../hooks';
import { rupees, shortRupees } from '../../../lib/money';
import type { FeeInvoice, FeeOverview } from '../../../types';
import { Columns, Donut, Head, MeterRow, Stat, Stats } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel, SelectField, Tabs } from '../../ui';
import { FeePlans } from './FeePlans';
import { InvoiceDrawer } from './InvoiceDrawer';
import { Invoices } from './Invoices';
import { NewFeeDialog } from './NewFeeDialog';

const Figures: React.FC<{ data: FeeOverview }> = ({ data }) => (
  <>
    <Panel>
      <Head title="This year" note={`${data.invoices} invoices`} />
      <Donut
        label="Fees this year"
        middle={`${Math.round(data.percent)}%`}
        note="collected"
        slices={[
          { name: 'Collected', value: data.collected, tone: 'deep', text: shortRupees(data.collected) },
          { name: 'Not due yet', value: data.notDue, tone: 'second', text: shortRupees(data.notDue) },
          { name: 'Overdue', value: data.overdue, tone: 'risk', text: shortRupees(data.overdue) },
        ]}
      />
    </Panel>
    {data.byClass.length > 0 && (
      <Panel>
        <Head title="Collected by class" />
        <div className="grid gap-3">
          {data.byClass.map((c) => (
            <div key={c.classId}>
              <MeterRow label={c.name} value={c.percent} />
              {c.overdue > 0 && <p className="mt-1 text-xs text-risk">{rupees(c.overdue)} overdue</p>}
            </div>
          ))}
        </div>
      </Panel>
    )}
  </>
);

export const SchoolFees: React.FC = () => {
  const years = useAcademicYears();
  const [pickedYear, setPickedYear] = useState('');
  const yearId = pickedYear || years.data?.find((y) => y.isCurrent)?.id || years.data?.[0]?.id;
  const overview = useFeeOverview(yearId, !years.isLoading);
  const [tab, setTab] = useState<'invoices' | 'plans'>('invoices');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<FeeInvoice | null>(null);
  const data = overview.data;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Tabs
          label="Show"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'invoices', label: 'Invoices' },
            { value: 'plans', label: 'Fee plans' },
          ]}
          className="bg-surface"
        />
        <div className="flex flex-wrap items-end gap-2">
            {(years.data?.length ?? 0) > 1 && (
              <SelectField label="School year" value={yearId} onChange={(e) => setPickedYear(e.target.value)}>
                {years.data!.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </SelectField>
            )}
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              New fee
            </Button>
        </div>
      </div>

      {overview.isError && <ErrorNote error={overview.error} what="the fee totals" onRetry={() => void overview.refetch()} />}
      {data && data.invoices > 0 && (
        <Stats>
          <Stat main label="Collected" value={shortRupees(data.collected)} note={`${Math.round(data.percent)}%`} icon={CircleCheck} />
          <Stat
            label="Overdue"
            value={shortRupees(data.overdue)}
            note={`${data.overdueStudents} ${data.overdueStudents === 1 ? 'student' : 'students'}`}
            icon={CircleAlert}
            tone="risk"
          />
          <Stat label="Not due yet" value={shortRupees(data.notDue)} icon={Clock} tone="second" />
          <Stat label="Billed this year" value={shortRupees(data.billed)} icon={ReceiptText} />
        </Stats>
      )}

      <div className="mt-4">
        <Columns
          side={
            overview.isLoading || years.isLoading ? (
              <Panel>
                <Loading rows={6} />
              </Panel>
            ) : data && data.invoices > 0 ? (
              <Figures data={data} />
            ) : null
          }
        >
          <Panel>
            {data?.invoices === 0 && tab === 'invoices' ? (
              <Empty title="No fees yet" action={<Button onClick={() => setAdding(true)}>Set up the first fee</Button>}>
                Choose a class and what it pays. Every student in it gets an invoice.
              </Empty>
            ) : tab === 'invoices' ? (
              <Invoices yearId={yearId} onOpen={setOpen} />
            ) : (
              <FeePlans yearId={yearId} />
            )}
          </Panel>
        </Columns>
      </div>

      <InvoiceDrawer invoice={open} onClose={() => setOpen(null)} canRecord />
      {adding && <NewFeeDialog yearId={yearId} onClose={() => setAdding(false)} />}
    </>
  );
};
