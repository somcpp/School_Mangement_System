/**
 * @file Figures.tsx
 * @description Ways to show one number: a ring with a mark, a bar with a mark, and a row of squares.
 */
import React from 'react';
import { cn } from '../../lib/utils';
import type { Tone } from '../../lib/tones';

const clamp = (value: number) => Math.min(100, Math.max(0, value));

interface RingProps {
  /** 0 to 100. */
  value: number;
  /** A line that matters, such as 75% attendance. */
  mark?: number;
  size?: number;
  tone?: Tone;
  onDeep?: boolean;
  /** Read out, and shown under the number. */
  label: string;
  /** Shown in place of the percentage. */
  children?: React.ReactNode;
}

export const Ring: React.FC<RingProps> = ({ value, mark, size = 160, tone, onDeep = false, label, children }) => {
  const small = size < 90;
  const width = small ? 13 : 10;
  return (
    <div
      role="img"
      aria-label={`${label}: ${Math.round(value)}%${mark ? `, ${mark}% needed` : ''}`}
      data-tone={tone}
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 120 120" className="absolute inset-0" aria-hidden>
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth={width} stroke={onDeep ? 'var(--deep-raised)' : 'var(--line)'} />
        {value > 0 && (
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            strokeWidth={width}
            strokeLinecap="round"
            stroke={tone ? 'var(--tone)' : onDeep ? 'var(--accent)' : 'var(--strong)'}
            pathLength={100}
            strokeDasharray={`${clamp(value)} 100`}
            transform="rotate(-90 60 60)"
          />
        )}
        {mark !== undefined && (
          <line
            x1="60"
            y1="2"
            x2="60"
            y2="18"
            strokeWidth="3.5"
            stroke={onDeep ? 'var(--on-deep)' : 'var(--risk)'}
            transform={`rotate(${mark * 3.6} 60 60)`}
          />
        )}
      </svg>
      <span className="relative text-center leading-tight">
        <b className={cn('block', small ? 'text-sm' : 'text-[26px]', onDeep ? 'text-on-deep' : 'text-heading')}>
          {children ?? `${Math.round(value)}%`}
        </b>
        {!small && <span className={cn('text-xs', onDeep ? 'text-deep-quiet' : 'text-muted')}>{label}</span>}
      </span>
    </div>
  );
};

interface MeterProps {
  value: number;
  mark?: number;
  tone?: Tone;
  label: string;
  className?: string;
}

/** A thin bar. Put the number beside it. */
export const Meter: React.FC<MeterProps> = ({ value, mark, tone, label, className }) => (
  <span
    role="img"
    aria-label={`${label}: ${Math.round(value)}%`}
    data-tone={tone}
    className={cn('relative block h-1.75 min-w-12 flex-1 rounded-full bg-border', className)}
  >
    <span
      className={cn('absolute inset-y-0 left-0 rounded-full', tone ? 'bg-tone' : 'bg-strong')}
      style={{ width: `${clamp(value)}%` }}
    />
    {mark !== undefined && <span className="absolute -inset-y-0.75 w-0.5 bg-risk" style={{ left: `${mark}%` }} />}
  </span>
);

/** A name, its value and a bar under both. */
export const MeterRow: React.FC<MeterProps & { end?: React.ReactNode }> = ({ label, value, end, ...meter }) => (
  <div>
    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
      <span className="min-w-0 truncate">{label}</span>
      <b className="text-heading">{end ?? `${Math.round(value)}%`}</b>
    </div>
    <Meter label={label} value={value} {...meter} />
  </div>
);

/** One square per person or thing: done, or not yet. Good up to about 40. */
export const Dots: React.FC<{ done: number; total: number; label: string; tone?: Tone }> = ({ done, total, label, tone = 'deep' }) => (
  <span role="img" aria-label={`${label}: ${done} of ${total}`} data-tone={tone} className="flex flex-wrap gap-1">
    {Array.from({ length: total }, (_, i) => (
      <i key={i} className={cn('size-2.5 rounded-[3px]', i < done ? 'bg-tone' : 'bg-border')} />
    ))}
  </span>
);
