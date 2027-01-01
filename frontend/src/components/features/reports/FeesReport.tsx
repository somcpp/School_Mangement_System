/**
 * @file FeesReport.tsx
 * @description Fee collection: how much is in, which classes are behind, and what is overdue.
 */
import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { Bars, Columns, Donut, Head, Hero, HeroFact, Meter, Row, Rows } from '../../show';
import { Button, Empty, ErrorNote, Loading, Pager, Panel, Table } from '../../ui';
import { useFeeReport } from '../../../hooks';
import { downloadCsv } from '../../../lib/csv';
import { rupees, shortRupees } from '../../../lib/money';
import { todayInIndia } from '../../../lib/utils';
import type { FeeReportData } from '../../../services';

const PAGE = 8;
const LAKH = 100_000;

const classTotals = (data: FeeReportData) => {
  const classes = new Map<string, { collected: number; pending: number }>();
  for (const f of data.feeStructures) {
    const c = classes.get(f.class) ?? { collected: 0, pending: 0 };
    classes.set(f.class, { collected: c.collected + f.totalCollected, pending: c.pending + f.totalPending });
  }
  return [...classes];
};

export const FeesReport: React.FC<{ schoolId?: string }> = ({ schoolId }) => {
  const query = useFeeReport(schoolId);
  const [page, setPage] = useState(1);
  if (query.isPending) return <Panel><Loading rows={7} label="Loading fees" /></Panel>;
  if (query.isError) return <ErrorNote error={query.error} what="fees" onRetry={() => void query.refetch()} />;
  const { totals, feeStructures } = query.data;
  if (!totals.invoicesCount) return <Panel><Empty title="No fee bills yet">Collection appears here once fees are set and bills are made.</Empty></Panel>;

  const classes = classTotals(query.data);
  const inLakh = Math.max(...classes.map(([, c]) => Math.max(c.collected, c.pending)), 0) >= LAKH;
  const scale = inLakh ? LAKH : 1000;
  const short = (amount: number) => Math.round((amount / scale) * 100) / 100;

  const behind = feeStructures.filter((f) => f.totalPending > 0).sort((a, b) => b.totalPending - a.totalPending).slice(0, 5);

  const download = () =>
    downloadCsv(`fees ${todayInIndia()}.csv`, [
      ['Fee', 'Class', 'Bills', 'Billed', 'Collected', 'Pending', 'Collected %'],
      ...feeStructures.map((f) => [f.name, f.class, f.invoicesCount, f.totalBilled, f.totalCollected, f.totalPending, f.collectionPercentage]),
      ['All bills', '', totals.invoicesCount, totals.totalBilled, totals.totalCollected, totals.totalPending, totals.collectionPercentage],
    ]);

  return (
    <Columns
      wide
      side={
        <>
        <Panel>
          <Head title="Where the money is" />
          <Donut
            label="Fees billed"
            middle={shortRupees(totals.totalBilled)}
            note="billed"
            slices={[
              { name: 'Collected', value: totals.totalCollected, tone: 'ok', text: shortRupees(totals.totalCollected) },
              { name: 'Not due yet', value: totals.notYetDue, tone: 'second', text: shortRupees(totals.notYetDue) },
              { name: 'Overdue', value: totals.overdue, tone: 'risk', text: shortRupees(totals.overdue) },
            ]}
          />
        </Panel>
        {behind.length > 0 && (
          <Panel>
            <Head title="Most still to collect" />
            <Rows>
              {behind.map((f) => (
                <Row key={f.id} title={`${f.class}, ${f.name}`} note={`${f.collectionPercentage}% collected`} end={<b className="text-sm text-heading">{shortRupees(f.totalPending)}</b>} />
              ))}
            </Rows>
          </Panel>
        )}
        </>
      }
    >
      <Hero
        kicker={`${totals.invoicesCount} bills, ${rupees(totals.totalBilled)}`}
        title={`${totals.collectionPercentage}% of fees collected`}
        progress={totals.collectionPercentage}
        actions={<Button variant="accent" onClick={download}><Download aria-hidden /> Download</Button>}
        aside={<HeroFact label="Overdue" value={shortRupees(totals.overdue)} note={`${totals.overdueInvoices} ${totals.overdueInvoices === 1 ? 'bill' : 'bills'} past the due date`} />}
      >
        {shortRupees(totals.totalCollected)} is in, {shortRupees(totals.totalPending)} is still to come.
      </Hero>
      {classes.length > 0 && (
        <Panel>
          <Head title="Class by class" note={inLakh ? 'In lakh rupees' : 'In thousand rupees'} />
          <Bars
            label={`Fees collected and pending in each class, in ${inLakh ? 'lakh' : 'thousand'} rupees`}
            data={classes.map(([x, c]) => ({ x, collected: short(c.collected), pending: short(c.pending) }))}
            series={[{ key: 'collected', name: 'Collected', tone: 'deep' }, { key: 'pending', name: 'Pending', tone: 'accent' }]}
            height={230}
          />
        </Panel>
      )}
      <Panel>
        <Head title="Each fee" />
        <Table
          label="Collection of each fee"
          rows={feeStructures.slice((page - 1) * PAGE, page * PAGE)}
          rowKey={(f) => f.id}
          columns={[
            { key: 'name', header: 'Fee', cell: (f) => <b className="font-semibold text-heading">{f.name}</b> },
            { key: 'class', header: 'Class', wideOnly: true, cell: (f) => f.class },
            { key: 'billed', header: 'Billed', right: true, wideOnly: true, cell: (f) => rupees(f.totalBilled) },
            { key: 'in', header: 'Collected', right: true, wideOnly: true, cell: (f) => rupees(f.totalCollected) },
            { key: 'pending', header: 'Pending', right: true, cell: (f) => rupees(f.totalPending) },
            {
              key: 'rate', header: 'Collected', right: true,
              cell: (f) => <span className="flex items-center justify-end gap-2.5"><Meter label={f.name} value={f.collectionPercentage} className="max-w-20" /><b className="w-12">{f.collectionPercentage}%</b></span>,
            },
          ]}
        />
        <Pager page={page} pageSize={PAGE} total={feeStructures.length} onPage={setPage} />
      </Panel>
    </Columns>
  );
};
