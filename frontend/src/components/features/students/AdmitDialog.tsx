/**
 * @file AdmitDialog.tsx
 * @description Admission form. Nothing is filled in that the office did not type.
 */
import React, { useId, useState } from 'react';
import { useAcademicYears, useAdmitStudent, useClasses } from '../../../hooks';
import { todayInIndia } from '../../../lib/utils';
import type { Gender } from '../../../types';
import { AvatarUploader } from '../../common/AvatarUploader';
import { Button, Dialog, ErrorNote, SelectField, TextAreaField, TextField, toast } from '../../ui';

const EMPTY = {
  admissionNo: '',
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '' as Gender | '',
  bloodGroup: '',
  classId: '',
  sectionId: '',
  rollNumber: '',
  emergencyContact: '',
  address: '',
  login: false,
  email: '',
  password: '',
  avatarUrl: '',
};
const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <fieldset className="grid grid-cols-2 gap-3">
    <legend className="mb-2 text-sm font-bold text-heading">{title}</legend>
    {children}
  </fieldset>
);

export const AdmitDialog: React.FC<{ open: boolean; onClose: () => void; onAdmitted: (id: string) => void }> = ({
  open,
  onClose,
  onAdmitted,
}) => {
  const formId = useId();
  const [form, setForm] = useState(EMPTY);
  const classesQuery = useClasses();
  const yearsQuery = useAcademicYears();
  const admit = useAdmitStudent();

  const year = yearsQuery.data?.find((y) => y.isCurrent);
  const sections = classesQuery.data?.find((c) => c.id === form.classId)?.sections ?? [];
  const noYear = yearsQuery.isSuccess && !year;

  /** The value and change handler for one field. */
  const field = (name: Exclude<keyof typeof EMPTY, 'login'>) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [name]: e.target.value, ...(name === 'classId' && { sectionId: '' }) })),
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!year || !form.gender) return;
    const { login, email, password, avatarUrl, gender, ...rest } = form;
    const filled = Object.fromEntries(Object.entries(rest).filter(([, v]) => v.trim())) as typeof rest;
    admit.mutate(
      { ...filled, gender, academicYearId: year.id, ...(login && { createLoginAccount: true, email, password, avatarUrl: avatarUrl || undefined }) },
      {
        onSuccess: (student) => {
          toast.ok(`${form.firstName} ${form.lastName} was admitted`);
          setForm(EMPTY);
          onClose();
          onAdmitted(student.id);
        },
        onError: (error) => toast.error(error, 'The student was not admitted.'),
      }
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Admit a student"
      description={year ? `For the year ${year.name}` : undefined}
      className="max-w-xl"
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} busy={admit.isPending} disabled={!year}>
            Admit student
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={save} className="grid gap-5">
        {classesQuery.error && <ErrorNote error={classesQuery.error} what="the classes" onRetry={() => void classesQuery.refetch()} />}
        {noYear && <p className="rounded-2xl bg-risk-soft px-4 py-3 text-sm text-risk">Set a current school year before admitting students.</p>}

        <Group title="Student">
          <TextField label="First name" required autoComplete="off" {...field('firstName')} />
          <TextField label="Last name" required autoComplete="off" {...field('lastName')} />
          <TextField label="Date of birth" type="date" required max={todayInIndia()} {...field('dateOfBirth')} />
          <SelectField label="Gender" required {...field('gender')}>
            <option value="">Choose</option>
            <option value="FEMALE">Girl</option>
            <option value="MALE">Boy</option>
            <option value="OTHER">Other</option>
          </SelectField>
        </Group>

        <Group title="Class">
          <TextField label="Admission number" required autoComplete="off" {...field('admissionNo')} />
          <TextField label="Roll number (optional)" inputMode="numeric" autoComplete="off" {...field('rollNumber')} />
          <SelectField label="Class" required {...field('classId')}>
            <option value="">Choose</option>
            {classesQuery.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Section" required disabled={!form.classId} {...field('sectionId')}>
            <option value="">Choose</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectField>
        </Group>

        <Group title="Contact">
          <TextField label="Emergency contact" type="tel" required autoComplete="off" {...field('emergencyContact')} />
          <SelectField label="Blood group (optional)" {...field('bloodGroup')}>
            <option value="">Not known</option>
            {BLOOD.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </SelectField>
          <TextAreaField label="Address (optional)" rows={2} className="col-span-2" {...field('address')} />
        </Group>

        <div className="rounded-2xl bg-surface-raised p-4">
          <label className="flex items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              className="size-4 accent-(--strong)"
              checked={form.login}
              onChange={(e) => setForm((f) => ({ ...f, login: e.target.checked }))}
            />
            The student can sign in
          </label>
          {form.login && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <TextField label="Email" type="email" required autoComplete="off" {...field('email')} />
              <TextField label="First password" type="password" required minLength={6} autoComplete="new-password" {...field('password')} />
              <div className="col-span-2 flex items-center gap-4">
                <AvatarUploader
                  forSomeoneElse
                  currentAvatarUrl={form.avatarUrl}
                  fallbackName={form.firstName || 'Student'}
                  onAvatarChange={(url) => setForm((f) => ({ ...f, avatarUrl: url ?? '' }))}
                />
                <p className="text-xs text-muted">Photo, if you have one. JPEG, PNG or WEBP, up to 5 MB.</p>
              </div>
            </div>
          )}
        </div>
      </form>
    </Dialog>
  );
};
