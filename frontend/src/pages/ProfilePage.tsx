/**
 * @file ProfilePage.tsx
 * @description Who is signed in, as the school has them on record, and a way to change the password.
 */
import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import type { AuthUser } from '../context/AuthContext';
import { AvatarUploader } from '../components/common/AvatarUploader';
import { Button, Panel, Pill, TextField, toast } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { ROLE_NAMES } from '../lib/navigation';

/** Only what the server sent. A detail the school hasn't filled in is left out. */
function detailsOf(user: AuthUser): [string, string][] {
  const enrolment = user.studentProfile?.enrollments?.[0];
  const rows: [string, string | null | undefined][] = [
    ['Email', user.email],
    ['School', user.school?.name],
    ['Class', enrolment && `${enrolment.class.name} ${enrolment.section.name}`],
    ['Roll number', enrolment?.rollNumber],
    ['School year', enrolment?.academicYear?.name],
    ['Admission number', user.studentProfile?.admissionNo],
    ['Employee number', user.teacherProfile?.employeeId],
    ['Designation', user.teacherProfile?.designation],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

const empty = { current: '', next: '', again: '' };

const ChangePassword: React.FC = () => {
  const { logout } = useAuth();
  const [form, setForm] = useState(empty);
  const [mismatch, setMismatch] = useState(false);

  const change = useMutation({
    mutationFn: () =>
      api.post('/auth/change-password', { currentPassword: form.current, newPassword: form.next }),
    onSuccess: async () => {
      // The server signs out every device after a password change
      await logout();
      toast.ok('Password changed. Sign in with the new one.');
    },
  });

  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [key]: e.target.value });
    setMismatch(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.next !== form.again) return setMismatch(true);
    change.mutate();
  };

  return (
    <Panel>
      <h2 className="text-lg font-bold text-heading">Change password</h2>
      <p className="mb-4 text-sm text-muted">You will be signed out on every device.</p>
      <form onSubmit={submit} className="space-y-3">
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          value={form.current}
          onChange={set('current')}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          value={form.next}
          onChange={set('next')}
        />
        <TextField
          label="New password again"
          type="password"
          autoComplete="new-password"
          required
          error={mismatch ? 'The two new passwords are different.' : null}
          value={form.again}
          onChange={set('again')}
        />
        {change.isError && (
          <p role="alert" className="text-sm text-risk">
            {errorMessage(change.error)}
          </p>
        )}
        <Button type="submit" busy={change.isPending}>
          Change password
        </Button>
      </form>
    </Panel>
  );
};

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth();
  if (!user) return null;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel>
        <div className="mb-5 flex items-center gap-4">
          <AvatarUploader
            currentAvatarUrl={user.avatarUrl}
            onAvatarChange={(avatarUrl) => updateUser({ avatarUrl })}
            size="lg"
            fallbackName={user.name}
            allowDelete
          />
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-heading">{user.name}</h2>
            <Pill>{ROLE_NAMES[user.role]}</Pill>
          </div>
        </div>
        <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          {detailsOf(user).map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm break-words text-primary">{value}</dd>
            </div>
          ))}
        </dl>
        {user.school && <p className="mt-5 text-xs text-muted">If something here is wrong, ask the school office to correct it.</p>}
      </Panel>
      <ChangePassword />
    </div>
  );
};

export default ProfilePage;
