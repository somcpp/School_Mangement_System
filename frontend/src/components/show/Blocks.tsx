/**
 * @file Blocks.tsx
 * @description The pieces a screen is put together from: number tiles, the main panel, headings,
 * date blocks and rows with one action. docs/DESIGN.md says when to use which.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { Tone } from '../../lib/tones';

/** A heading with a quiet note or a button on the right. */
export const Head: React.FC<{ title: string; note?: React.ReactNode; action?: React.ReactNode; className?: string }> = ({
  title,
  note,
  action,
  className,
}) => (
  <div className={cn('mb-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2', className)}>
    <h2 className="text-base font-bold">{title}</h2>
    {note && <span className="text-xs text-muted">{note}</span>}
    {action}
  </div>
);

/** A page's main column with a side column of calendar, lists and figures. */
export const Columns: React.FC<{ side: React.ReactNode; children: React.ReactNode; wide?: boolean }> = ({
  side,
  children,
  wide = false,
}) => (
  <div
    className={cn(
      'grid items-start gap-4',
      wide ? 'xl:grid-cols-[minmax(0,1fr)_320px]' : 'xl:grid-cols-[minmax(0,1fr)_272px]'
    )}
  >
    <div className="grid min-w-0 grid-cols-1 content-start gap-4">{children}</div>
    <aside className="grid min-w-0 grid-cols-1 content-start gap-4 md:max-xl:grid-cols-2">{side}</aside>
  </div>
);

export const IconDot: React.FC<{ icon: LucideIcon; tone?: Tone; square?: boolean; size?: number; className?: string }> = ({
  icon: Icon,
  tone = 'deep',
  square = false,
  size = 40,
  className,
}) => (
  <span
    data-tone={tone}
    aria-hidden
    style={{ width: size, height: size }}
    className={cn('grid shrink-0 place-items-center bg-tone text-on-tone', square ? 'rounded-[11px]' : 'rounded-full', className)}
  >
    <Icon style={{ width: size * 0.45, height: size * 0.45 }} />
  </span>
);

interface StatProps {
  label: string;
  value: React.ReactNode;
  /** A few words after the number. */
  note?: React.ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  /** The one number that matters most on the screen gets the deep background. */
  main?: boolean;
  /** Where the number can be looked into. */
  to?: string;
}

export const Stat: React.FC<StatProps> = ({ label, value, note, icon, tone = 'deep', main = false, to }) => {
  const look = cn(
    'flex items-center justify-between gap-3 rounded-3xl px-4.5 py-4 transition duration-200',
    main ? 'bg-deep text-on-deep' : 'bg-surface',
    to && (main ? 'hover:brightness-110' : 'hover:bg-second-soft')
  );
  const inside = (
    <>
      <span className="min-w-0">
        <span className={cn('block text-sm', main ? 'text-deep-quiet' : 'text-muted')}>{label}</span>
        <span className={cn('flex flex-wrap items-baseline gap-x-1.5 text-xl font-bold tracking-[-0.02em]', !main && 'text-heading')}>
          {value}
          {note && <small className={cn('text-xs font-semibold tracking-normal', main ? 'text-deep-quiet' : 'text-muted')}>{note}</small>}
        </span>
      </span>
      <IconDot icon={icon} tone={main ? 'accent' : tone} size={44} className="max-sm:hidden" />
    </>
  );
  return to ? (
    <Link to={to} className={look}>
      {inside}
    </Link>
  ) : (
    <div className={look}>{inside}</div>
  );
};

/** A row of number tiles. */
export const Stats: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{children}</div>
);

interface HeroProps {
  /** A short line above: when, or what this is. */
  kicker: React.ReactNode;
  title: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  /** A second fact, in its own lighter box. */
  aside?: React.ReactNode;
  /** How far through something is, 0 to 100. */
  progress?: number;
  className?: string;
}

/** The most important thing on the screen. One per screen. */
export const Hero: React.FC<HeroProps> = ({ kicker, title, children, actions, aside, progress, className }) => (
  <section
    className={cn(
      'on-deep grid items-center gap-5 rounded-3xl bg-deep px-5 py-5 text-on-deep sm:px-6 sm:py-5.5 md:grid-cols-[minmax(0,1fr)_auto]',
      className
    )}
  >
    <div className="min-w-0">
      <p className="text-sm text-deep-quiet">{kicker}</p>
      <h2 className="mt-1 text-[22px] leading-tight font-bold tracking-[-0.02em] sm:text-[27px]">{title}</h2>
      {children && <div className="mt-1 text-sm text-deep-quiet">{children}</div>}
      {progress !== undefined && (
        <div className="mt-4 h-1.5 max-w-105 overflow-hidden rounded-full bg-deep-raised">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      )}
      {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
    </div>
    {aside && <div className="min-w-48 rounded-2xl bg-deep-raised px-4.5 py-3.5">{aside}</div>}
  </section>
);

/** What goes in a Hero's aside: a small label, one big value, a small note. */
export const HeroFact: React.FC<{ label: string; value: React.ReactNode; note?: React.ReactNode }> = ({ label, value, note }) => (
  <>
    <p className="text-xs text-deep-quiet">{label}</p>
    <p className="my-0.5 text-2xl font-bold">{value}</p>
    {note && <p className="text-xs text-deep-quiet">{note}</p>}
  </>
);

/** Day and month in a coloured block. */
export const DateBlock: React.FC<{ date: string | Date; tone?: Tone }> = ({ date, tone = 'deep' }) => {
  const d = new Date(date);
  const part = (options: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-IN', { ...options, timeZone: 'Asia/Kolkata' });
  return (
    <span data-tone={tone} className="w-13 shrink-0 rounded-[13px] bg-tone py-2 text-center text-xs leading-tight text-on-tone">
      <b className="block text-[18px]">{part({ day: 'numeric' })}</b>
      {part({ month: 'short' })}
    </span>
  );
};

interface RowProps {
  /** An icon, a photo or a date block. */
  lead?: React.ReactNode;
  title: React.ReactNode;
  note?: React.ReactNode;
  /** One button, a pill or a number. */
  end?: React.ReactNode;
}

export const Rows: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <ul className={cn('divide-y divide-border', className)}>{children}</ul>
);

export const Row: React.FC<RowProps> = ({ lead, title, note, end }) => (
  <li className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
    {lead}
    <span className="min-w-0 flex-1">
      <b className="block text-sm font-bold text-heading">{title}</b>
      {note && <span className="block text-xs text-muted">{note}</span>}
    </span>
    {end}
  </li>
);

/** A small coloured door to somewhere else. */
export const Tile: React.FC<{ to: string; tone?: Tone; label?: string; title: string; note?: string; icon?: LucideIcon }> = ({
  to,
  tone = 'second',
  label,
  title,
  note,
  icon: Icon,
}) => (
  <Link
    to={to}
    data-tone={tone}
    className="relative block rounded-2xl bg-tone-soft px-4 py-3.5 text-tone-ink transition duration-200 hover:-translate-y-0.5"
  >
    {Icon && <Icon className="absolute top-3.5 right-3.5 size-5 opacity-80" aria-hidden />}
    {label && <span className="block text-xs">{label}</span>}
    <b className="block pr-6 text-lg">{title}</b>
    {note && <span className="block text-xs">{note}</span>}
  </Link>
);
