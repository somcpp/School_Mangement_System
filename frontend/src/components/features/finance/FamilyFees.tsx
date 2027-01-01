/**
 * @file FamilyFees.tsx
 * @description One student's fees for the year: what is due and when, what is paid, and what it
 * covers. A parent can pay. A student only looks.
 */
import React, { useState } from 'react';
import { isAxiosError } from 'axios';
import { CalendarClock, CreditCard } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { usePayOnline, useSelectedChild, useStudentInvoices } from '../../../hooks';
import { dayKey, dayMonth, daysUntil, fromToday, longDay } from '../../../lib/dates';
import { rupees } from '../../../lib/money';
import type { FeeInvoice } from '../../../types';
import { Chain, Columns, Head, Hero, HeroFact, MeterRow, Month, Path, type DayMark, type PathStep } from '../../show';
import { Button, Empty, ErrorNote, Loading, Panel, Pill, Tabs, toast } from '../../ui';
import { InvoiceDrawer } from './InvoiceDrawer';
import { METHODS, standing } from './words';

/** More than this would not fit across a page. */
const MAX_STEPS = 6;

const kicker = (invoice: FeeInvoice) => {
  const days = daysUntil(invoice.dueDate);
  return days < 0 ? `Overdue, it was due ${longDay(invoice.dueDate)}` : `Due ${fromToday(invoice.dueDate)}, ${longDay(invoice.dueDate)}`;
};

const FamilyFees: React.FC<{ studentId: string; name?: string; canPay: boolean }> = ({ studentId, name, canPay }) => {
  const { user } = useAuth();
  const query = useStudentInvoices(studentId);
  const pay = usePayOnline();
  const [open, setOpen] = useState<FeeInvoice | null>(null);

  if (query.isError) return <ErrorNote error={query.error} what="the fees" onRetry={() => void query.refetch()} />;
  if (!query.data) {
    return (
      <Panel>
        <Loading rows={8} />
      </Panel>
    );
  }
  const invoices = query.data;
  if (invoices.length === 0) {
    return (
      <Panel>
        <Empty title="No fees yet">When the school sends an invoice it shows here, with the date it is due.</Empty>
      </Panel>
    );
  }

  // Oldest unpaid first: that is the one to deal with
  const next = invoices.find((i) => i.balanceAmount > 0);
  const total = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const paid = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const shown = next ?? invoices[invoices.length - 1];
  const itemsTotal = shown.items.reduce((sum, i) => sum + i.amount, 0);

  const steps: PathStep[] = invoices.slice(-MAX_STEPS).map((i) => ({
    id: i.id,
    title: i.feeType,
    note: i.balanceAmount > 0 ? dayMonth(i.dueDate) : 'Paid',
    state: i.balanceAmount <= 0 ? 'past' : i.id === next?.id ? 'now' : 'next',
  }));
  const marks: Record<string, DayMark> = {};
  for (const i of invoices) {
    marks[dayKey(i.dueDate)] = { tone: i.balanceAmount <= 0 ? 'ok' : i.overdue ? 'risk' : 'amber', label: `${i.feeType} due` };
  }

  const payNow = (invoice: FeeInvoice) =>
    pay.mutate(
      { invoice, payer: { name: user?.name, email: user?.email, school: user?.school?.name } },
      {
        onSuccess: (done) => done && toast.ok(`${invoice.feeType} is paid`),
        // Razorpay gives its own reason, which is worth showing
        onError: (error) => toast.error(isAxiosError(error) ? error : error.message),
      }
    );

  return (
    <>
      <Columns
        side={
          <>
            {shown.items.length > 0 && (
              <Panel>
                <Head title="What it covers" note={shown.feeType} />
                <div className="grid gap-3.5">
                  {shown.items.map((item) => (
                    <MeterRow key={item.name} label={item.name} value={(item.amount / itemsTotal) * 100} end={rupees(item.amount)} />
                  ))}
                </div>
              </Panel>
            )}
            <Panel>
              <Month key={studentId} marks={marks} start={dayKey(shown.dueDate).slice(0, 7)} />
              <p className="mt-3 flex items-center gap-2 text-xs text-muted">
                <CalendarClock className="size-4 shrink-0" aria-hidden />
                {shown.feeType}: {longDay(shown.dueDate)}
              </p>
            </Panel>
          </>
        }
      >
        <Hero
          kicker={next ? kicker(next) : 'Nothing to pay now'}
          title={next ? rupees(next.balanceAmount) : 'All fees are paid'}
          progress={(paid / total) * 100}
          aside={<HeroFact label="Paid this year" value={rupees(paid)} note={`of ${rupees(total)}`} />}
          actions={
            next &&
            (canPay ? (
              <>
                <Button variant="accent" busy={pay.isPending} onClick={() => payNow(next)}>
                  <CreditCard aria-hidden />
                  Pay {rupees(next.balanceAmount)}
                </Button>
                <Button variant="deep" onClick={() => setOpen(next)}>
                  See the invoice
                </Button>
              </>
            ) : (
              <Button variant="deep" onClick={() => setOpen(next)}>
                See the invoice
              </Button>
            ))
          }
        >
          {next
            ? `${next.feeType}${name ? ` for ${name}` : ''}. ${canPay ? 'You can also pay at the school office.' : 'A parent can pay it here or at the school office.'}`
            : 'Every receipt is below.'}
        </Hero>

        <Panel>
          <Head title="Through the year" note={`${invoices.filter((i) => i.balanceAmount <= 0).length} of ${invoices.length} paid`} />
          <Path label="Fees through the year" steps={steps} />
        </Panel>

        <Panel>
          <Head title="Invoices and receipts" />
          <Chain
            label="Invoices and receipts, newest first"
            steps={[...invoices].reverse().map((i) => {
              const { text, tone } = standing(i);
              const last = i.receipts[i.receipts.length - 1];
              return {
                id: i.id,
                when: dayMonth(i.dueDate),
                title: i.feeType,
                note: last ? `Paid ${longDay(last.paidAt)}, ${METHODS[last.paymentMethod]}, receipt ${last.receiptNumber}` : `${text}, invoice ${i.invoiceNumber}`,
                tone: tone === 'ok' ? 'ok' : tone === 'risk' ? 'risk' : 'amber',
                end: (
                  <span className="flex items-center gap-2.5">
                    <b className="text-sm text-heading max-sm:hidden">{rupees(i.totalAmount)}</b>
                    <Pill tone={tone} className="max-sm:hidden">
                      {text}
                    </Pill>
                    <Button size="sm" variant="second" aria-label={`Open ${i.feeType}`} onClick={() => setOpen(i)}>
                      Open
                    </Button>
                  </span>
                ),
              };
            })}
          />
        </Panel>
      </Columns>
      <InvoiceDrawer invoice={open} onClose={() => setOpen(null)} />
    </>
  );
};

export const StudentFees: React.FC = () => {
  const studentId = useAuth().user?.studentProfile?.id;
  return studentId ? (
    <FamilyFees studentId={studentId} canPay={false} />
  ) : (
    <Panel>
      <Empty title="Your account is not linked to a student yet">Ask the school office to link it.</Empty>
    </Panel>
  );
};

export const ParentFees: React.FC = () => {
  const { childrenQuery, children, selectedChildId, setSelectedChildId } = useSelectedChild();
  if (childrenQuery.isError) return <ErrorNote error={childrenQuery.error} what="your children" onRetry={() => void childrenQuery.refetch()} />;
  if (childrenQuery.isLoading) {
    return (
      <Panel>
        <Loading rows={8} />
      </Panel>
    );
  }
  if (children.length === 0) {
    return (
      <Panel>
        <Empty title="No child is linked to your account yet">Ask the school office to link them.</Empty>
      </Panel>
    );
  }
  return (
    <>
      {children.length > 1 && (
        <Tabs
          label="Child"
          value={selectedChildId}
          onChange={setSelectedChildId}
          options={children.map((c) => ({ value: c.id, label: c.firstName }))}
          className="mb-4 bg-surface"
        />
      )}
      <FamilyFees key={selectedChildId} studentId={selectedChildId} name={children.find((c) => c.id === selectedChildId)?.firstName} canPay />
    </>
  );
};
