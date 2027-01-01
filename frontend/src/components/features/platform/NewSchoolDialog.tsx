/** Adds a school with its first admin. The plan sets how many students it can have. */
import React, { useState } from 'react';
import { useCreateSchool, useSubscriptionPlans } from '../../../hooks';
import type { PlanId } from '../../../services';
import { rupees } from '../../../lib/money';
import { Button, Dialog, SelectField, TextField, toast } from '../../ui';

const BLANK = { name: '', code: '', email: '', phone: '', address: '', adminName: '', adminEmail: '', adminPassword: '' };

export const NewSchoolDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const plans = useSubscriptionPlans();
  const create = useCreateSchool();
  const [form, setForm] = useState(BLANK);
  const [planId, setPlanId] = useState<PlanId>('BASIC');
  const plan = plans.data?.find((p) => p.id === planId);
  const field = (name: keyof typeof BLANK) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan) return;
    create.mutate(
      { ...form, phone: form.phone || undefined, address: form.address || undefined, plan: planId, maxStudents: plan.maxStudents },
      {
        onSuccess: () => {
          toast.ok(`${form.name} is added`);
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
      title="Add a school"
      className="max-w-xl"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="new-school" busy={create.isPending} disabled={!plan}>
            Add school
          </Button>
        </>
      }
    >
      <form id="new-school" onSubmit={save} className="grid gap-3.5 sm:grid-cols-2">
        <TextField label="School name" required minLength={2} {...field('name')} />
        <TextField label="Short code" hint="Letters, numbers and dashes" required pattern="[A-Za-z0-9_\-]{2,20}" {...field('code')} />
        <TextField label="School email" type="email" required {...field('email')} />
        <TextField label="Phone" type="tel" {...field('phone')} />
        <TextField label="Address" className="sm:col-span-2" {...field('address')} />
        <SelectField
          label="Plan"
          className="sm:col-span-2"
          value={planId}
          hint={plan ? `${rupees(plan.monthlyPrice)} a month, up to ${plan.maxStudents.toLocaleString('en-IN')} students` : plans.isError ? 'Could not load the plans' : 'Loading the plans'}
          onChange={(e) => setPlanId(e.target.value as PlanId)}
        >
          {plans.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <h3 className="text-sm font-bold sm:col-span-2">First admin</h3>
        <TextField label="Name" required minLength={2} {...field('adminName')} />
        <TextField label="Email" type="email" required {...field('adminEmail')} />
        <TextField label="First password" type="password" autoComplete="new-password" hint="At least 8 characters. Ask them to change it." required minLength={8} className="sm:col-span-2" {...field('adminPassword')} />
      </form>
    </Dialog>
  );
};
