/**
 * @file DayRibbon.tsx
 * @description A school day as a ribbon of coloured lessons. Width is time, so breaks are thin.
 * What is over fades, and a marker travels through the lesson that is on now. `DayStack` is the
 * same day standing up, for narrow places.
 */
import React, { useEffect, useRef } from 'react';
import { Coffee, Utensils, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { clock, lengthOf, positionIn, stateOf, type DaySlot } from '../../lib/schoolDay';
import type { Tone } from '../../lib/tones';
import { cn } from '../../lib/utils';
import { useNow } from './useNow';

export interface LessonLook {
  title: string;
  /** Who and where, one line each. */
  lines: (string | null | undefined)[];
  tone: Tone;
  icon: LucideIcon;
  /** Opens this page. */
  to?: string;
  /** Opens something on this page. */
  onOpen?: () => void;
  /** Something to remember for this lesson, such as homework due. */
  badge?: string;
}

interface DayProps {
  slots: DaySlot[];
  look: (slot: DaySlot) => LessonLook;
  label: string;
  /** False when the day shown is not today: nothing is over and nothing is on. */
  live?: boolean;
}

const breakIcon = (slot: DaySlot) => (slot.title === 'Lunch' ? Utensils : Coffee);

/** A lesson that can be opened is a link or a button; otherwise it is only a block. */
const Shell: React.FC<{ look: LessonLook; className: string; children: React.ReactNode }> = ({ look, className, children }) => {
  const open = cn(className, 'transition duration-200 hover:brightness-95 dark:hover:brightness-115');
  if (look.to) return <Link to={look.to} className={open}>{children}</Link>;
  if (look.onOpen) return <button type="button" onClick={look.onOpen} className={open}>{children}</button>;
  return <div className={className}>{children}</div>;
};

const colours = (now: boolean) => (now ? 'bg-tone text-on-tone' : 'bg-tone-soft text-tone-ink');

export const DayRibbon: React.FC<DayProps> = ({ slots, look, label, live = true }) => {
  const { time } = useNow();
  const scroller = useRef<HTMLOListElement>(null);
  const here = useRef<HTMLLIElement>(null);
  const at = positionIn(slots, time);
  const currentId = live ? at.current?.id : undefined;

  // On a phone the day is wider than the screen: start at the lesson that is on
  useEffect(() => {
    if (scroller.current && here.current) scroller.current.scrollLeft = here.current.offsetLeft - 48;
  }, [currentId]);

  return (
    <ol ref={scroller} aria-label={label} className={cn('relative flex items-stretch gap-1 overflow-x-auto pb-1', currentId && 'pt-8')}>
      {slots.map((slot) => {
        const state = live ? stateOf(slot, time) : 'next';
        const now = state === 'now';
        const pin = now && (
          <span
            className="absolute -top-8 z-10 flex -translate-x-1/2 flex-col items-center"
            style={{ left: `clamp(2.4rem, ${at.progress}%, calc(100% - 2.4rem))` }}
          >
            <span className="rounded-full bg-deep px-2.5 py-1 text-xs font-bold whitespace-nowrap text-on-deep">{at.minutesLeft} min left</span>
            <i aria-hidden className="h-2.5 w-0.5 bg-deep" />
          </span>
        );
        const place = { ref: now ? here : undefined, 'aria-current': now ? ('time' as const) : undefined };

        if (slot.kind === 'break') {
          const Icon = breakIcon(slot);
          return (
            <li key={slot.id} {...place} title={`${slot.title}, ${clock(slot.start)} to ${clock(slot.end)}`} style={{ flexGrow: now ? 30 : 4 }} className={cn('relative min-w-9 basis-9', now && 'min-w-24')}>
              {pin}
              <span className={cn('grid h-full place-items-center content-center gap-1.5 rounded-2xl text-xs', now ? 'bg-second text-on-second' : 'text-muted', state === 'past' && 'opacity-50')}>
                <Icon className="size-4.5" aria-hidden />
                <span className={cn(!now && 'sr-only')}>{slot.title}</span>
                <span className="text-[11px]">{clock(slot.start)}</span>
              </span>
            </li>
          );
        }
        if (slot.kind === 'free') {
          return (
            <li key={slot.id} {...place} style={{ flexGrow: lengthOf(slot) }} className="relative min-w-24 basis-0">
              {pin}
              <span className={cn('flex h-full flex-col rounded-2xl border-2 border-dashed border-border-dark p-3 text-xs text-muted', state === 'past' && 'opacity-50')}>
                {clock(slot.start)}
                <b className="mt-auto text-sm">Free</b>
              </span>
            </li>
          );
        }
        const lesson = look(slot);
        const Icon = lesson.icon;
        return (
          <li key={slot.id} {...place} data-tone={lesson.tone} style={{ flexGrow: lengthOf(slot) * (now ? 1.4 : 1) }} className={cn('relative min-w-25 basis-0', now && 'min-w-33')}>
            {pin}
            <Shell
              look={lesson}
              className={cn('relative flex h-full min-h-33 w-full flex-col overflow-hidden rounded-2xl p-3 text-left text-xs', colours(now), state === 'past' && !lesson.badge && 'opacity-50')}
            >
              <span className="flex items-center justify-between gap-1">
                <Icon aria-hidden className={now ? 'size-6' : 'size-5'} />
                <span className="font-semibold">{clock(slot.start)}</span>
                {state === 'past' && <span className="sr-only">Over</span>}
              </span>
              {lesson.badge && <b className="mt-2 self-start rounded-full bg-accent px-2 py-0.5 text-[11px] text-on-accent">{lesson.badge}</b>}
              <b className={cn('mt-auto pt-3 leading-tight', now ? 'text-lg' : 'text-sm')}>{lesson.title}</b>
              {lesson.lines.filter(Boolean).map((line) => (
                <span key={line} className="relative block truncate">{line}</span>
              ))}
              {now && <i aria-hidden className="absolute inset-y-0 left-0 bg-on-tone opacity-12" style={{ width: `${at.progress}%` }} />}
            </Shell>
          </li>
        );
      })}
    </ol>
  );
};

export const DayStack: React.FC<DayProps> = ({ slots, look, label, live = true }) => {
  const { time } = useNow();
  const at = positionIn(slots, time);
  return (
    <ol aria-label={label} className="grid grid-cols-1 gap-1">
      {slots.map((slot) => {
        const state = live ? stateOf(slot, time) : 'next';
        const now = state === 'now';
        const faded = state === 'past' && 'opacity-50';
        if (slot.kind !== 'lesson') {
          const Icon = breakIcon(slot);
          return (
            <li key={slot.id} aria-current={now ? 'time' : undefined} className={cn('flex items-center gap-2 rounded-xl px-3 py-1 text-xs text-muted', now && 'bg-second py-2 font-bold text-on-second', faded)}>
              {slot.kind === 'break' && <Icon className="size-3.5" aria-hidden />}
              {slot.title}
              <span className="ml-auto">{clock(slot.start)}</span>
            </li>
          );
        }
        const lesson = look(slot);
        const Icon = lesson.icon;
        return (
          <li key={slot.id} data-tone={lesson.tone} aria-current={now ? 'time' : undefined}>
            <Shell look={lesson} className={cn('relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3 text-left text-xs', now ? 'py-3.5' : 'py-2', colours(now), faded)}>
              <Icon aria-hidden className="size-4.5 shrink-0" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm">{lesson.title}</b>
                <span className="block truncate">{lesson.lines.filter(Boolean).join(', ')}</span>
              </span>
              <span className="shrink-0 text-right font-semibold">{now ? `${at.minutesLeft} min left` : clock(slot.start)}</span>
              {now && <i aria-hidden className="absolute inset-y-0 left-0 bg-on-tone opacity-12" style={{ width: `${at.progress}%` }} />}
            </Shell>
          </li>
        );
      })}
    </ol>
  );
};

/** One line on how the day stands, for the heading above it. */
export const dayNote = (slots: DaySlot[], time: string) => {
  const at = positionIn(slots, time);
  if (at.phase === 'before') return `Starts at ${clock(slots[0].start)}`;
  if (at.phase === 'after') return 'School is over for today';
  return at.phase === 'during' ? `Ends at ${clock(slots[slots.length - 1].end)}` : '';
};
