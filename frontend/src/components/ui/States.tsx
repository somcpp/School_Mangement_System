/**
 * @file States.tsx
 * @description What a screen shows when it has nothing to show yet: loading, empty, or an error.
 */
import React from 'react';
import { CircleAlert } from 'lucide-react';
import { errorMessage } from '../../lib/api';
import { Button } from './Button';

/** Pale blocks in place of the content. */
export const Loading: React.FC<{ rows?: number; label?: string }> = ({ rows = 4, label = 'Loading' }) => (
  <div role="status" aria-label={label} className="grid gap-3 py-2">
    {Array.from({ length: rows }, (_, i) => (
      <span key={i} className="h-9 animate-pulse rounded-lg bg-surface-raised" style={{ width: `${100 - (i % 3) * 12}%` }} />
    ))}
  </div>
);

export const Empty: React.FC<{ title: string; children?: React.ReactNode; action?: React.ReactNode }> = ({
  title,
  children,
  action,
}) => (
  <div className="px-4 py-10 text-center">
    <p className="font-bold text-heading">{title}</p>
    {children && <p className="mx-auto mt-1 max-w-sm text-xs text-muted">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/** Shows the server's own message, with a way to try again. */
export const ErrorNote: React.FC<{ error: unknown; what: string; onRetry?: () => void }> = ({ error, what, onRetry }) => (
  <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-risk-soft px-4 py-3">
    <CircleAlert className="size-4.5 shrink-0 text-risk" aria-hidden />
    <div className="min-w-0 flex-1">
      <p className="font-bold text-risk">Could not load {what}</p>
      <p className="text-xs">{errorMessage(error)}</p>
    </div>
    {onRetry && (
      <Button variant="plain" size="sm" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);
