/** Sets what a class pays, then makes an invoice for every student in it. */
import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useClasses, useCreateFeePlan } from '../../../hooks';
import { rupees } from '../../../lib/money';
import { Button, Dialog, SelectField, TextField, toast } from '../../ui';

interface Line {
  id: number;
  name: string;
  amount: string;
}

export const NewFeeDialog: React.FC<{ yearId?: string; onClose: () => void }> = ({ yearId, onClose }) => {
  const classes = useClasses();
  const create = useCreateFeePlan();
  const [classId, setClassId] = useState('');
  const [name, setName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [lines, setLines] = useState<Line[]>([{ id: 1, name: 'Tuition', amount: '' }]);
  const total = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
  const change = (id: number, patch: Partial<Line>) => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearId) {
      toast.error('Add a school year first.');
      return;
    }
    create.mutate(
      { academicYearId: yearId, classId, name: name.trim(), dueDate, items: lines.map((l) => ({ name: l.name.trim(), amount: Number(l.amount) })) },
      {
        onSuccess: ({ billed, billingError }) => {
          if (billingError) toast.error(billingError, 'The fee was saved, but no invoices were made. Bill the class from Fee plans.');
          else toast.ok(`Fee saved, ${billed} invoices made`);
          onClose();
        },
        onError: (error) => toast.error(error),
      }
    );
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="New fee"
      description="Every active student in the class gets an invoice."
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="new-fee" busy={create.isPending}>
            Save and bill the class
          </Button>
        </>
      }
    >
      <form id="new-fee" onSubmit={save} className="grid gap-3.5">
        <TextField label="Name" placeholder="Quarter 1 fee" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Class" required value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">Choose</option>
            {classes.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <TextField label="Due on" type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-bold text-heading">What it covers</legend>
          {lines.map((line, i) => (
            <div key={line.id} className="grid grid-cols-[minmax(0,1fr)_112px_auto] items-end gap-2">
              <TextField label={`Item ${i + 1}`} required value={line.name} onChange={(e) => change(line.id, { name: e.target.value })} />
              <TextField label="Amount (₹)" type="number" inputMode="decimal" min={1} step="0.01" required value={line.amount} onChange={(e) => change(line.id, { amount: e.target.value })} />
              <Button
                variant="quiet"
                size="icon"
                aria-label={`Remove item ${i + 1}`}
                disabled={lines.length === 1}
                onClick={() => setLines((all) => all.filter((l) => l.id !== line.id))}
              >
                <X aria-hidden />
              </Button>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3">
            <Button variant="quiet" size="sm" onClick={() => setLines((all) => [...all, { id: Date.now(), name: '', amount: '' }])}>
              <Plus aria-hidden />
              Add an item
            </Button>
            <span className="text-sm text-muted">
              Each student pays <b className="text-heading">{rupees(total)}</b>
            </span>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
};
