/**
 * @file LandingPage.tsx
 * @description The public page: what SchoolHub does, demo accounts to try, and real plan prices.
 * Everything here is true of the app today. Add a feature here only once it works.
 */
import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import homeDark from '../assets/home-dark.webp';
import homeLight from '../assets/home-light.webp';
import { DarkButton, ThemePicker } from '../components/layout/ThemePicker';
import { RegisterSchool } from '../components/features/welcome/RegisterSchool';
import { rupees } from '../components/features/welcome/rupees';
import { Button, ErrorNote, Loading, Logo, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSubscriptionPlans } from '../hooks';
import { homeFor } from '../lib/navigation';
import type { SubscriptionPlanItem } from '../services/subscription.service';

const PEOPLE = [
  {
    as: 'admin',
    who: 'School admin',
    does: ['Admit students and add teachers', 'Build the timetable for every class', 'Record fee payments, with a receipt number for each', 'Plan exams and read reports'],
  },
  {
    as: 'teacher',
    who: 'Teacher',
    does: ['Take the register for their own classes', 'Set homework, with files', 'Enter marks and see the grade at once'],
  },
  {
    as: 'student',
    who: 'Student',
    does: ['See the week, with rooms and teachers', 'Hand in homework with a file', 'Check results and attendance'],
  },
  {
    as: 'parent',
    who: 'Parent',
    does: ['Follow each child from one account', 'See which fees are due and what was paid', 'See attendance, homework and results'],
  },
];

const INDIA = [
  ['75% attendance', 'Anyone below the level needed for board exams is easy to spot.'],
  ['CBSE grades', 'Marks become grades from A1 to E on the report card.'],
  ['Fees the way schools take them', 'Cash, UPI, cheque or bank transfer, in full or in parts.'],
  ['Each school on its own', 'Many schools use one system, and none can see another.'],
];

export const LandingPage: React.FC = () => {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const plans = useSubscriptionPlans();
  const [yearly, setYearly] = useState<'month' | 'year'>('month');
  const [chosen, setChosen] = useState<SubscriptionPlanItem['id']>('PRO');
  const registering = params.has('register');

  const register = (plan: SubscriptionPlanItem['id']) => {
    setChosen(plan);
    setParams({ register: '1' }, { replace: true });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="relative z-20 flex h-18 items-center gap-2.5">
        <Logo className="mr-auto" />
        <DarkButton />
        <ThemePicker />
        <Link to={user ? homeFor(user.role) : '/login'} className="flex h-10 items-center rounded-lg bg-accent px-4 font-bold text-on-accent">
          {user ? 'Open app' : 'Sign in'}
        </Link>
      </header>

      <main>
        <section className="grid items-center gap-10 py-10 lg:grid-cols-[5fr_7fr] lg:py-16">
          <div>
            <h1 className="text-4xl leading-[1.12] font-bold tracking-[-0.03em] text-balance sm:text-5xl">
              See what your school needs today
            </h1>
            <p className="mt-4 max-w-md text-base text-muted">
              Attendance, timetable, homework, exams, fees and notices for Indian schools, with a view for everyone from the
              principal to the parent.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link to="/login?as=admin" className="flex h-11 items-center gap-2 rounded-lg bg-accent px-5 font-bold text-on-accent">
                Try the demo school
              </Link>
              <Button variant="second" className="h-11 px-5" onClick={() => register('PRO')}>
                Register a school
              </Button>
            </div>
          </div>
          <figure>
            <img
              src={isDark ? homeDark : homeLight}
              width={1280}
              height={800}
              alt="A student's home: the lesson on now, the day as a ribbon of lessons, homework and attendance."
              className="w-full rounded-3xl shadow-float"
            />
            <figcaption className="mt-2.5 text-center text-xs text-muted">A student's home in the demo school</figcaption>
          </figure>
        </section>

        <section aria-labelledby="people" className="py-10">
          <h2 id="people" className="text-2xl font-bold">
            What each person can do
          </h2>
          <ul className="mt-5 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {PEOPLE.map((p) => (
              <li key={p.as} className="flex flex-col border-t-3 border-accent pt-4">
                <h3 className="text-base font-bold">{p.who}</h3>
                <ul className="mt-2 mb-4 grid gap-2">
                  {p.does.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                <Link to={`/login?as=${p.as}`} className="mt-auto inline-flex items-center gap-1.5 self-start font-bold text-link hover:underline">
                  Look around as this person <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="india" className="my-6 rounded-3xl bg-second px-5 py-8 text-on-second sm:px-9">
          <h2 id="india" className="text-2xl font-bold text-on-second">
            Made for Indian schools
          </h2>
          <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {INDIA.map(([title, text]) => (
              <div key={title}>
                <dt className="font-bold">{title}</dt>
                <dd className="mt-0.5 max-w-prose">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="plans" className="py-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="plans" className="text-2xl font-bold">
                Plans
              </h2>
              <p className="mt-1 text-muted">Every plan has every feature. They differ in how many students you have.</p>
            </div>
            <Tabs
              label="Price for"
              value={yearly}
              onChange={setYearly}
              options={[
                { value: 'month', label: 'Monthly' },
                { value: 'year', label: 'Yearly' },
              ]}
            />
          </div>
          <div className="mt-5 rounded-3xl bg-surface px-5 py-2">
            {plans.isLoading ? (
              <Loading rows={3} label="Loading plans" />
            ) : plans.isError ? (
              <ErrorNote error={plans.error} what="the plans" onRetry={plans.refetch} />
            ) : (
              <ul>
                {plans.data?.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border py-4 last:border-0">
                    <div className="min-w-44 flex-1">
                      <h3 className="text-base font-bold">{p.name}</h3>
                      <p className="text-muted">Up to {p.maxStudents.toLocaleString('en-IN')} students</p>
                    </div>
                    <p>
                      <b className="text-xl text-heading">{rupees(yearly === 'year' ? p.annualPrice : p.monthlyPrice)}</b>{' '}
                      <span className="text-muted">a {yearly}</span>
                    </p>
                    <Button variant="second" onClick={() => register(p.id)}>
                      Try 14 days free
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-3 border-t border-border py-6 text-xs text-muted">
        <span>SchoolHub</span>
        <span>The demo school and everyone in it are made up.</span>
      </footer>

      <RegisterSchool
        key={chosen}
        open={registering}
        onClose={() => setParams({}, { replace: true })}
        plans={plans.data ?? []}
        firstPlan={chosen}
      />
    </div>
  );
};

export default LandingPage;
