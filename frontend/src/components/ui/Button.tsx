/**
 * @file Button.tsx
 * @description The app's button. `primary` is for the one main action on a screen.
 */
import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-bold whitespace-nowrap transition duration-200 hover:brightness-[0.96] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 dark:hover:brightness-110 [&_svg]:size-4',
  {
    variants: {
      variant: {
        primary: 'bg-deep text-on-deep hover:brightness-125',
        /** The main action on a deep panel. */
        accent: 'bg-accent text-on-accent',
        /** A second action on a deep panel. */
        deep: 'bg-deep-raised text-on-deep hover:brightness-110',
        second: 'bg-second text-on-second',
        plain: 'bg-surface-raised text-primary',
        quiet: 'text-primary hover:bg-surface-raised',
        danger: 'bg-risk text-on-status',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        icon: 'size-10',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Shows a spinner and blocks a second click while saving. */
  busy?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, busy = false, disabled, type = 'button', children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {busy && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
);
Button.displayName = 'Button';
