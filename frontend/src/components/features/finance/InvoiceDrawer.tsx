/** One invoice: what it is for, its receipts, and for the school office a payment to record. */
import React, { useState } from 'react';
import { useCollectPayment } from '../../../hooks';
import { dayMonth, fullDate } from '../../../lib/dates';
import { rupees } from '../../../lib/money';
import type { FeeInvoice, PaymentMethod } from '../../../types';
import { Chain, Meter } from '../../show';
import { Button, Drawer, Pill, SelectField, TextField, toast } from '../../ui';
import { METHODS, standing } from './words';

/** Online payments are recorded by the payment itself, never by hand. */
const AT_OFFICE = (Object.keys(METHODS) as PaymentMethod[]).filter((m) => m !== 'ONLINE');

const PaymentForm: React.FC<{ invoice: FeeInvoice; onDone: () => void }> = ({ invoice, onDone }) => {
  const collect = useCollectPayment();
  const [amount, setAmount] = useState(String(invoice.balanceAmount));
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [reference, setReference] = useState('');
  const value = Number(amount);
  const wrong = amount !== '' && (!(value > 0) || value > invoice.balanceAmount) ? `Between ₹1 and ${rupees(invoice.balanceAmount)}` : null;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    collect.mutate(
      { feeInvoiceId: invoice.id, amount: value, paymentMethod: method, transactionRef: reference.trim() || undefined },
      {
        onSuccess: () => {
          toast.ok(`${rupees(value)} recorded for ${invoice.studentName}`);
          onDone();
        },
        onError: (error) => toast.error(error),
      }
    );
  };

  return (
    <form onSubmit={save} className="mt-5 grid gap-3 rounded-2xl bg-second-soft p-4">
      <h3 className="text-sm font-bold">Record a payment</h3>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Amount (₹)" type="number" inputMode="decimal" min={1} step="0.01" required value={amount} error={wrong} onChange={(e) => setAmount(e.target.value)} />
        <SelectField label="Paid by" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
          {AT_OFFICE.map((m) => (
            <option key={m} value={m}>
              {METHODS[m]}
            </option>
          ))}
        </SelectField>
      </div>
      {method !== 'CASH' && (
        <TextField label="Reference" hint="The UPI, cheque or bank number, if there is one" value={reference} onChange={(e) => setReference(e.target.value)} />
      )}
      <Button type="submit" busy={collect.isPending} disabled={!amount || Boolean(wrong)}>
        Save payment
      </Button>
    </form>
  );
};

export const InvoiceDrawer: React.FC<{ invoice: FeeInvoice | null; onClose: () => void; canRecord?: boolean }> = ({
  invoice,
  onClose,
  canRecord = false,
}) => {
  if (!invoice) return null;
  const { text, tone } = standing(invoice);
  return (
    <Drawer
      open
      onClose={onClose}
      title={canRecord ? invoice.studentName : invoice.feeType}
      description={canRecord && invoice.class ? `${invoice.class} ${invoice.section ?? ''}, ${invoice.feeType}` : `Invoice ${invoice.invoiceNumber}`}
    >
      <div className="on-deep rounded-2xl bg-deep p-4 text-on-deep">
        <p className="flex items-center justify-between gap-3 text-sm text-deep-quiet">
          {invoice.balanceAmount > 0 ? 'Left to pay' : 'Paid in full'}
          <Pill tone={tone}>{text}</Pill>
        </p>
        <p className="mt-1 text-2xl font-bold">{rupees(invoice.balanceAmount > 0 ? invoice.balanceAmount : invoice.totalAmount)}</p>
        <p className="mb-3 text-xs text-deep-quiet">
          {rupees(invoice.paidAmount)} of {rupees(invoice.totalAmount)} paid, due {fullDate(invoice.dueDate)}
        </p>
        <Meter label="Paid" tone="accent" value={(invoice.paidAmount / invoice.totalAmount) * 100} className="bg-deep-raised" />
      </div>

      {canRecord && invoice.balanceAmount > 0 && invoice.status !== 'VOID' && <PaymentForm key={invoice.id} invoice={invoice} onDone={onClose} />}

      {invoice.items.length > 0 && (
        <>
          <h3 className="mt-5 mb-1 text-sm font-bold">What it covers</h3>
          <dl className="divide-y divide-border text-sm">
            {invoice.items.map((item) => (
              <div key={item.name} className="flex justify-between gap-3 py-2">
                <dt>{item.name}</dt>
                <dd className="font-semibold">{rupees(item.amount)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <h3 className="mt-5 mb-1 text-sm font-bold">Receipts</h3>
      {invoice.receipts.length === 0 ? (
        <p className="text-sm text-muted">No payment yet.</p>
      ) : (
        <Chain
          label="Receipts"
          compact
          steps={invoice.receipts.map((r) => ({
            id: r.id,
            when: dayMonth(r.paidAt),
            title: METHODS[r.paymentMethod],
            note: r.receiptNumber,
            tone: 'ok',
            end: <b className="text-sm">{rupees(r.amount)}</b>,
          }))}
        />
      )}
      {canRecord && <p className="mt-5 text-xs text-muted">Invoice {invoice.invoiceNumber}, admission number {invoice.admissionNo}</p>}
    </Drawer>
  );
};
