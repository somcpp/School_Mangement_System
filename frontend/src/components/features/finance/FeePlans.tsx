/** What each class pays and when: the year's fees across, one row for each class. */
import React from 'react';
import { useFeePlans, useGenerateInvoices } from '../../../hooks';
import { dayMonth, daysUntil } from '../../../lib/dates';
import { rupees } from '../../../lib/money';
import type { FeePlan } from '../../../types';
import { Path, type PathStep } from '../../show';
import { Button, Empty, ErrorNote, Loading, Table, toast, type Column } from '../../ui';

const keyOf = (plan: FeePlan) => `${plan.name}|${plan.dueDate?.slice(0, 10) ?? ''}`;

const Amount: React.FC<{ plan?: FeePlan }> = ({ plan }) => {
  const bill = useGenerateInvoices();
  if (!plan) return <span className="text-muted">None</span>;
  if (plan._count.invoices > 0 || !plan.dueDate) return rupees(Number(plan.totalAmount));
  const { academicYearId, dueDate } = plan;
  return (
    <span className="inline-flex items-center gap-2">
      {rupees(Number(plan.totalAmount))}
      <Button
        size="sm"
        variant="second"
        busy={bill.isPending}
        onClick={() =>
          bill.mutate(
            { academicYearId, dueDate: dueDate.slice(0, 10), feeStructureId: plan.id, classId: plan.class.id },
            {
              onSuccess: ({ generatedCount }) => toast.ok(`${generatedCount} invoices made for ${plan.class.name}`),
              onError: (error) => toast.error(error),
            }
          )
        }
      >
        Bill the class
      </Button>
    </span>
  );
};

export const FeePlans: React.FC<{ yearId?: string }> = ({ yearId }) => {
  const query = useFeePlans(yearId);
  if (query.isError) return <ErrorNote error={query.error} what="the fee plans" onRetry={() => void query.refetch()} />;
  if (!query.data) return <Loading rows={8} />;
  if (query.data.length === 0) return <Empty title="No fee plans yet">Use New fee to set what a class pays and when.</Empty>;

  const fees = [...new Map(query.data.map((p) => [keyOf(p), p])).values()].sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
  const classes = [...new Map(query.data.map((p) => [p.class.id, p.class.name])).entries()]
    .map(([id, name]) => ({ id, name, plans: new Map(query.data.filter((p) => p.class.id === id).map((p) => [keyOf(p), p])) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const next = fees.findIndex((f) => f.dueDate && daysUntil(f.dueDate) >= 0);
  const steps: PathStep[] = fees.map((f, i) => ({
    id: keyOf(f),
    title: f.name,
    note: f.dueDate ? dayMonth(f.dueDate) : 'No date',
    state: next === -1 || i < next ? 'past' : i === next ? 'now' : 'next',
  }));
  const columns: Column<(typeof classes)[number]>[] = [
    { key: 'class', header: 'Class', cell: (c) => <b className="text-heading">{c.name}</b> },
    ...fees.map((f) => ({ key: keyOf(f), header: f.name, right: true, cell: (c: (typeof classes)[number]) => <Amount plan={c.plans.get(keyOf(f))} /> })),
  ];
  return (
    <>
      {fees.length <= 6 && (
        <div className="mb-5">
          <Path label="Fees through the year" steps={steps} />
        </div>
      )}
      <Table label="Fees by class" columns={columns} rows={classes} rowKey={(c) => c.id} />
    </>
  );
};
