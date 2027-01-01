/**
 * @file RegisterSchool.tsx
 * @description Registers a school: its details, then the plan. A trial needs no payment; a paid
 * plan opens Razorpay first. The server sets the price and checks the payment.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { api, errorMessage } from '../../../lib/api';
import { cn } from '../../../lib/utils';
import type { SubscriptionPlanItem } from '../../../services/subscription.service';
import { openRazorpayModal } from '../../../utils/razorpay';
import { Button, Dialog, TextField } from '../../ui';
import { rupees } from './rupees';

type Cycle = 'MONTHLY' | 'ANNUALLY';

interface Props {
  open: boolean;
  onClose: () => void;
  plans: SubscriptionPlanItem[];
  firstPlan: SubscriptionPlanItem['id'];
}

const EMPTY = {
  schoolName: '',
  schoolCode: '',
  schoolEmail: '',
  schoolPhone: '',
  schoolAddress: '',
  adminName: '',
  adminEmail: '',
  adminPassword: '',
};

export const RegisterSchool: React.FC<Props> = ({ open, onClose, plans, firstPlan }) => {
  const { registerSchool } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<'school' | 'plan'>('school');
  const [form, setForm] = useState(EMPTY);
  const [planId, setPlanId] = useState(firstPlan);
  const [cycle, setCycle] = useState<Cycle>('MONTHLY');
  const [pay, setPay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plan = plans.find((p) => p.id === planId);
  const price = (p: SubscriptionPlanItem) => (cycle === 'ANNUALLY' ? p.annualPrice : p.monthlyPrice);
  const field = (name: keyof typeof EMPTY) => ({
    name,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  const takePayment = async () => {
    const { data } = (await api.post('/auth/subscription-order', { plan: planId, billingCycle: cycle })).data;
    const paid = await openRazorpayModal({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      name: 'SchoolHub',
      description: `${plan?.name} plan, paid ${cycle === 'ANNUALLY' ? 'yearly' : 'monthly'}`,
      order_id: data.orderId,
      prefill: { name: form.adminName, email: form.adminEmail, contact: form.schoolPhone },
    });
    return {
      razorpayOrderId: paid.razorpay_order_id,
      razorpayPaymentId: paid.razorpay_payment_id,
      razorpaySignature: paid.razorpay_signature,
    };
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (step === 'school') {
      setStep('plan');
      return;
    }
    setBusy(true);
    try {
      const payment = pay ? await takePayment() : {};
      await registerSchool({ ...form, plan: planId, billingCycle: cycle, ...payment });
      navigate('/dashboard');
    } catch (err) {
      // Razorpay reports "closed by the user" and its own failures as plain errors
      setError(errorMessage(err, err instanceof Error ? err.message : undefined));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Register your school"
      description={step === 'school' ? 'Step 1 of 2. The school and its first admin.' : 'Step 2 of 2. Choose a plan.'}
      className="max-w-lg"
      footer={
        <>
          {step === 'plan' && (
            <Button variant="plain" onClick={() => setStep('school')} disabled={busy}>
              Back
            </Button>
          )}
          <Button type="submit" form="register-school" busy={busy} disabled={step === 'plan' && !plan}>
            {step === 'school' ? 'Continue' : pay && plan ? `Pay ${rupees(price(plan))}` : 'Start the trial'}
          </Button>
        </>
      }
    >
      <form id="register-school" onSubmit={submit} className="grid gap-3.5">
        {error && (
          <p role="alert" className="rounded-xl bg-risk-soft px-3.5 py-2.5 text-risk">
            {error}
          </p>
        )}
        {step === 'school' ? (
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextField label="School name" required minLength={2} className="sm:col-span-2" {...field('schoolName')} />
            <TextField
              label="School code"
              hint="A short name, such as DPA-DELHI"
              required
              minLength={2}
              maxLength={20}
              pattern="[A-Za-z0-9_\-]+"
              title="Letters, numbers, dashes and underscores"
              {...field('schoolCode')}
            />
            <TextField label="School email" type="email" required {...field('schoolEmail')} />
            <TextField label="Phone (optional)" type="tel" {...field('schoolPhone')} />
            <TextField label="City (optional)" {...field('schoolAddress')} />
            <TextField label="Admin's name" required minLength={2} autoComplete="name" className="sm:col-span-2" {...field('adminName')} />
            <TextField label="Admin's email" type="email" required autoComplete="username" {...field('adminEmail')} />
            <TextField
              label="Password"
              hint="At least 8 characters"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              {...field('adminPassword')}
            />
          </div>
        ) : (
          <>
            <Choices
              legend="How to start"
              value={pay ? 'pay' : 'trial'}
              onChange={(v) => setPay(v === 'pay')}
              options={[
                { value: 'trial', label: 'Free trial', detail: '14 days, no payment' },
                { value: 'pay', label: 'Pay now', detail: 'UPI, card or net banking' },
              ]}
            />
            <Choices
              legend="Plan"
              value={planId}
              onChange={setPlanId}
              options={plans.map((p) => ({
                value: p.id,
                label: p.name,
                detail: `Up to ${p.maxStudents.toLocaleString('en-IN')} students`,
                end: rupees(price(p)),
              }))}
            />
            <Choices
              legend="Paid"
              value={cycle}
              onChange={setCycle}
              options={[
                { value: 'MONTHLY', label: 'Monthly' },
                { value: 'ANNUALLY', label: 'Yearly', detail: '12 months for the price of 10' },
              ]}
            />
          </>
        )}
      </form>
    </Dialog>
  );
};

interface ChoicesProps<T extends string> {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; detail?: string; end?: string }[];
}

function Choices<T extends string>({ legend, value, onChange, options }: ChoicesProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs text-muted">{legend}</legend>
      <div className={cn('grid gap-2', options.length === 2 && 'sm:grid-cols-2')}>
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer items-center gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5 has-checked:bg-second has-checked:text-on-second has-focus-visible:outline-2 has-focus-visible:outline-link"
          >
            <input type="radio" name={legend} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span className="min-w-0 flex-1">
              <b className="block">{o.label}</b>
              {o.detail && <span className="text-xs">{o.detail}</span>}
            </span>
            {o.end && <b>{o.end}</b>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
