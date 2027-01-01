/**
 * @file Chain.tsx
 * @description Steps joined by a line. Down the page for a day or a history; across for the stages
 * of one thing, such as four fee quarters or an exam from date sheet to results.
 */
import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { Tone } from '../../lib/tones';

export type StepState = 'past' | 'now' | 'next';

export interface ChainStep {
  id: string;
  /** Left of the line: a time or a date. */
  when?: string;
  title: React.ReactNode;
  note?: React.ReactNode;
  state?: StepState;
  tone?: Tone;
  end?: React.ReactNode;
}

export const Chain: React.FC<{ steps: ChainStep[]; label: string; compact?: boolean }> = ({ steps, label, compact = false }) => (
  <ol aria-label={label}>
    {steps.map((step, i) => {
      const now = step.state === 'now';
      return (
        <li
          key={step.id}
          aria-current={now ? 'step' : undefined}
          data-tone={step.tone ?? 'second'}
          className={cn(
            'relative grid items-center gap-3 px-2.5',
            step.when === undefined ? 'grid-cols-[14px_minmax(0,1fr)_auto]' : 'grid-cols-[46px_14px_minmax(0,1fr)_auto]',
            compact ? 'py-1.5' : 'py-2.5',
            now && 'rounded-xl bg-deep text-on-deep',
            step.state === 'past' && 'opacity-65'
          )}
        >
          {step.when !== undefined && <span className={cn('text-xs', now ? 'text-deep-quiet' : 'text-muted')}>{step.when}</span>}
          <span className="relative grid h-full place-items-center">
            {i > 0 && <i className="absolute top-[-11px] bottom-1/2 w-0.5 bg-border" />}
            {i < steps.length - 1 && <i className="absolute top-1/2 bottom-[-11px] w-0.5 bg-border" />}
            <i className={cn('relative size-3.5 rounded-full border-[3px]', now ? 'border-deep bg-accent ring-2 ring-accent' : 'border-surface bg-tone ring-1 ring-tone')} />
          </span>
          <span className="min-w-0">
            <b className="block text-sm font-semibold">{step.title}</b>
            {step.note && <span className={cn('block text-xs', now ? 'text-deep-quiet' : 'text-muted')}>{step.note}</span>}
          </span>
          {step.end}
        </li>
      );
    })}
  </ol>
);

export interface PathStep {
  id: string;
  title: string;
  note?: React.ReactNode;
  state: StepState;
}

/** Across the page. A step that is done has a tick. */
export const Path: React.FC<{ steps: PathStep[]; label: string; onDeep?: boolean }> = ({ steps, label, onDeep = false }) => (
  <ol aria-label={label} className="isolate flex">
    {steps.map((step, i) => (
      <li key={step.id} aria-current={step.state === 'now' ? 'step' : undefined} className="relative min-w-0 flex-1 px-1 text-center">
        {i > 0 && (
          <i
            className={cn(
              'absolute top-3.5 right-1/2 left-[-50%] h-0.75',
              step.state === 'next' ? (onDeep ? 'bg-deep-raised' : 'bg-border') : onDeep ? 'bg-accent' : 'bg-strong'
            )}
          />
        )}
        <span
          className={cn(
            'relative z-10 mx-auto grid size-7.5 place-items-center rounded-full text-xs font-bold',
            step.state === 'past' && (onDeep ? 'bg-accent text-on-accent' : 'bg-strong text-on-strong'),
            step.state === 'now' && (onDeep ? 'bg-on-deep text-deep ring-4 ring-deep-line' : 'bg-accent text-on-accent ring-4 ring-accent-soft'),
            step.state === 'next' && (onDeep ? 'bg-deep-raised text-deep-quiet' : 'bg-surface-raised text-muted ring-1 ring-border')
          )}
        >
          {step.state === 'past' ? <Check className="size-4" aria-label="Done" /> : i + 1}
        </span>
        <b className={cn('mt-2 block text-xs', onDeep ? 'text-on-deep' : 'text-heading')}>{step.title}</b>
        {step.note && <span className={cn('block text-xs', onDeep ? 'text-deep-quiet' : 'text-muted')}>{step.note}</span>}
      </li>
    ))}
  </ol>
);
