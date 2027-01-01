/**
 * @file LoginPage.tsx
 * @description Sign in, with one-click demo accounts for people looking around.
 */
import React, { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { SchoolDay } from '../components/features/login/SchoolDay';
import { Button, Logo, TextField } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import { DEMO_ACCOUNTS } from '../lib/demo';
import { homeFor, pageFor } from '../lib/navigation';

export const LoginPage: React.FC = () => {
  const { user, login, sessionEnded } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const as = useSearchParams()[0].get('as');
  const wanted = DEMO_ACCOUNTS.find((d) => d.as === as);

  const [email, setEmail] = useState(wanted?.email ?? '');
  const [password, setPassword] = useState(wanted?.password ?? '');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    // Back to the page they asked for, when their role has it
    const allowed = from && pageFor(user.role, from.split('?')[0]);
    return <Navigate to={allowed ? from : homeFor(user.role)} replace />;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section aria-label="About SchoolHub" className="on-deep flex flex-col justify-between gap-10 bg-deep p-10 text-on-deep max-lg:hidden xl:p-14">
        <Link to="/" className="w-fit rounded-lg">
          <Logo onDeep />
        </Link>
        <div>
          <h2 className="max-w-md text-[34px] leading-tight font-bold tracking-[-0.03em]">See what your school needs today</h2>
          <p className="mt-3 max-w-md text-base text-deep-quiet">Attendance, timetable, homework, exams, fees and notices in one place.</p>
        </div>
        <SchoolDay />
      </section>

      <div className="mx-auto flex w-full max-w-sm flex-col justify-center px-4 py-8">
        <Link to="/" className="mb-6 w-fit rounded-lg lg:hidden">
          <Logo />
        </Link>

        <div>
          <h1 className="text-[27px] font-bold tracking-[-0.02em]">Sign in</h1>
          <p className="mt-0.5 text-sm text-muted">Use the email and password your school gave you.</p>

          {(error || sessionEnded) && (
            <p role="alert" className={`mt-4 rounded-xl px-3.5 py-2.5 ${error ? 'bg-risk-soft text-risk' : 'bg-second text-on-second'}`}>
              {error ?? 'You were signed out because the session ended. Sign in to carry on.'}
            </p>
          )}

          <form onSubmit={submit} className="mt-4 grid gap-3.5">
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="relative">
              <TextField
                label="Password"
                type={visible ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Hide password' : 'Show password'}
                className="absolute right-1 bottom-1 grid size-8 place-items-center rounded-md bg-surface text-muted hover:text-primary"
              >
                {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
            <Button type="submit" busy={busy} className="mt-1 w-full">
              Sign in
            </Button>
          </form>
        </div>

        <section aria-labelledby="demo" className="mt-7 rounded-3xl bg-second-soft p-4.5">
          <h2 id="demo" className="text-sm font-bold">
            Just looking around?
          </h2>
          <p className="mt-0.5 mb-3 text-xs text-muted">Fill in a demo account. The school and everyone in it are made up.</p>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((d) => (
              <Button
                key={d.as}
                variant={d.email === email ? 'primary' : 'second'}
                aria-pressed={d.email === email}
                size="sm"
                onClick={() => {
                  setEmail(d.email);
                  setPassword(d.password);
                  setError(null);
                }}
              >
                {d.name}
              </Button>
            ))}
          </div>
        </section>
        <p className="mt-5 text-sm text-muted">
          New school?{' '}
          <Link to="/?register=1" className="font-bold text-link hover:underline">
            Register it
          </Link>
        </p>
      </div>
    </main>
  );
};

export default LoginPage;
