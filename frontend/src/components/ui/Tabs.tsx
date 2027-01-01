/**
 * @file Tabs.tsx
 * @description A row of choices that switches what is shown below it.
 */
import { cn } from '../../lib/utils';

interface TabsProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}

export function Tabs<T extends string>({ label, value, onChange, options, className }: TabsProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex max-w-full overflow-x-auto rounded-lg bg-surface-raised', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-9 shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors',
            o.value === value ? 'bg-second text-on-second' : 'text-muted hover:text-primary'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
