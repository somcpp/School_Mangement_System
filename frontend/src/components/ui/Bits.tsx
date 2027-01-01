/**
 * @file Bits.tsx
 * @description Small parts used on almost every screen: panel, page header, pill, avatar and logo.
 */
import React, { useState } from 'react';
import { cn } from '../../lib/utils';

export const Panel: React.FC<React.ComponentProps<'section'>> = ({ className, ...props }) => (
  <section className={cn('rounded-3xl bg-surface p-4.5', className)} {...props} />
);

/** The line under the page title, with the page's buttons beside it. The title itself is in the top bar. */
export const PageHeader: React.FC<{ children?: React.ReactNode; actions?: React.ReactNode }> = ({ children, actions }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <p className="text-sm text-muted">{children}</p>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

const tones = {
  second: 'bg-second text-on-second',
  accent: 'bg-accent text-on-accent',
  quiet: 'bg-surface-raised text-primary',
  deep: 'bg-deep text-on-deep',
  tone: 'bg-tone-soft text-tone-ink',
  ok: 'bg-ok-soft text-ok',
  risk: 'bg-risk-soft text-risk',
};

export const Pill: React.FC<{ tone?: keyof typeof tones; children: React.ReactNode; className?: string }> = ({
  tone = 'second',
  children,
  className,
}) => (
  <span
    className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', tones[tone], className)}
  >
    {children}
  </span>
);

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase() || '?';
};

/** A photo, or initials when there is none or it can't be opened. The name is always beside it, so it is hidden from screen readers. */
export const Avatar: React.FC<{ name: string; src?: string | null; size?: number; className?: string }> = ({
  name,
  src,
  size = 36,
  className,
}) => {
  const [broken, setBroken] = useState<string | null>(null);
  const style = { width: size, height: size, fontSize: size * 0.34 };
  const shape = cn('shrink-0 rounded-full', className);
  if (src && broken !== src) {
    return <img src={src} alt="" style={style} className={cn(shape, 'object-cover')} onError={() => setBroken(src)} />;
  }
  return (
    <span aria-hidden style={style} className={cn(shape, 'inline-grid place-items-center bg-accent font-bold text-on-accent')}>
      {initials(name)}
    </span>
  );
};

export const Logo: React.FC<{ className?: string; onDeep?: boolean }> = ({ className, onDeep = false }) => (
  <span
    className={cn(
      'inline-flex items-center gap-2.5 text-[19px] font-bold tracking-[-0.03em]',
      onDeep ? 'text-on-deep' : 'text-heading',
      className
    )}
  >
    <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
      <path d="M3 13L16 5l13 8v3H3z" fill="var(--accent)" />
      <path d="M6 18h20v9H6z" fill="var(--second)" />
      <path d="M13 27v-6a3 3 0 0 1 6 0v6z" fill={onDeep ? 'var(--deep)' : 'var(--strong)'} />
      <circle cx="16" cy="11.5" r="1.9" fill={onDeep ? 'var(--deep)' : 'var(--strong)'} />
    </svg>
    SchoolHub
  </span>
);
