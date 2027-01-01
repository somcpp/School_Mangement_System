/**
 * @file Field.tsx
 * @description A label, its control, and a hint or error, joined up for screen readers.
 */
import React, { useId } from 'react';
import { cn } from '../../lib/utils';

const control =
  'w-full min-h-10 rounded-lg border border-border-dark bg-surface px-3 py-2 text-sm text-primary transition-colors disabled:bg-surface-raised disabled:text-muted aria-invalid:border-risk';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
  className?: string;
}

interface ControlIds {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

const Field: React.FC<FieldProps & { children: (ids: ControlIds) => React.ReactNode }> = ({
  label,
  hint,
  error,
  className,
  children,
}) => {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': note ? `${id}-note` : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cn('mt-1 text-xs', error ? 'text-risk' : 'text-muted')}>
          {note}
        </p>
      )}
    </div>
  );
};

type Native<T> = Omit<T, 'className'> & FieldProps;

export const TextField: React.FC<Native<React.ComponentProps<'input'>>> = ({ label, hint, error, className, ...props }) => (
  <Field {...{ label, hint, error, className }}>{(ids) => <input className={control} {...ids} {...props} />}</Field>
);

export const SelectField: React.FC<Native<React.ComponentProps<'select'>>> = ({ label, hint, error, className, ...props }) => (
  <Field {...{ label, hint, error, className }}>{(ids) => <select className={control} {...ids} {...props} />}</Field>
);

export const TextAreaField: React.FC<Native<React.ComponentProps<'textarea'>>> = ({ label, hint, error, className, ...props }) => (
  <Field {...{ label, hint, error, className }}>{(ids) => <textarea rows={3} className={control} {...ids} {...props} />}</Field>
);
