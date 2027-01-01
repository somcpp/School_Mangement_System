/**
 * @file AddTeacherDialog.tsx
 * @description Adds a teacher and their sign-in. Classes and subjects are given in the timetable.
 */
import React, { useId, useState } from 'react';
import { useCreateTeacher } from '../../../hooks';
import type { Gender } from '../../../types';
import { AvatarUploader } from '../../common/AvatarUploader';
import { Button, Dialog, SelectField, TextField, toast } from '../../ui';

const EMPTY = {
  name: '',
  employeeId: '',
  email: '',
  password: '',
  phone: '',
  gender: '' as Gender | '',
  designation: '',
  qualification: '',
  joiningDate: '',
  avatarUrl: '',
};

export const AddTeacherDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const formId = useId();
  const [form, setForm] = useState(EMPTY);
  const create = useCreateTeacher();
  const field = (name: keyof typeof EMPTY) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.gender) return;
    const { gender, ...rest } = form;
    const filled = Object.fromEntries(Object.entries(rest).filter(([, v]) => v.trim())) as typeof rest;
    create.mutate(
      { ...filled, gender },
      {
        onSuccess: () => {
          toast.ok(`${form.name} was added`);
          setForm(EMPTY);
          onClose();
        },
        onError: (error) => toast.error(error, 'The teacher was not added.'),
      }
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add a teacher"
      description="They can sign in with this email and password straight away."
      className="max-w-xl"
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} busy={create.isPending}>
            Add teacher
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={save} className="grid grid-cols-2 gap-3">
        <div className="col-span-2 mb-1 flex items-center gap-4">
          <AvatarUploader
            forSomeoneElse
            currentAvatarUrl={form.avatarUrl}
            fallbackName={form.name || 'Teacher'}
            onAvatarChange={(url) => setForm((f) => ({ ...f, avatarUrl: url ?? '' }))}
          />
          <p className="text-xs text-muted">Photo, if you have one. JPEG, PNG or WEBP, up to 5 MB.</p>
        </div>
        <TextField label="Full name" required minLength={2} autoComplete="off" {...field('name')} />
        <TextField label="Employee number" required autoComplete="off" {...field('employeeId')} />
        <TextField label="Email" type="email" required autoComplete="off" {...field('email')} />
        <TextField label="First password" type="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters" {...field('password')} />
        <TextField label="Phone" type="tel" required autoComplete="off" {...field('phone')} />
        <SelectField label="Gender" required {...field('gender')}>
          <option value="">Choose</option>
          <option value="FEMALE">Woman</option>
          <option value="MALE">Man</option>
          <option value="OTHER">Other</option>
        </SelectField>
        <TextField label="Job title" required placeholder="Mathematics Teacher" autoComplete="off" {...field('designation')} />
        <TextField label="Qualification (optional)" autoComplete="off" {...field('qualification')} />
        <TextField label="Joined on (today if empty)" type="date" {...field('joiningDate')} />
      </form>
    </Dialog>
  );
};
