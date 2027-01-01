/**
 * @file Dialog.tsx
 * @description A dialog in the middle of the screen, and a drawer from the side.
 * Radix keeps focus inside, closes on Escape and returns focus afterwards.
 */
import React from 'react';
import * as Radix from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** Buttons, kept in view at the bottom. */
  footer?: React.ReactNode;
  className?: string;
}

const Shell: React.FC<DialogProps & { shape: string }> = ({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  shape,
}) => (
  <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
    <Radix.Portal>
      <Radix.Overlay className="fixed inset-0 z-40 bg-backdrop" />
      <Radix.Content
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn('fixed z-50 flex flex-col bg-surface shadow-float focus:outline-none', shape, className)}
      >
        <header className="flex items-start gap-3 px-5 pt-5 pb-3">
          <div className="min-w-0 flex-1">
            <Radix.Title className="text-base font-bold">{title}</Radix.Title>
            {description && <Radix.Description className="mt-0.5 text-xs text-muted">{description}</Radix.Description>}
          </div>
          <Radix.Close
            aria-label="Close"
            className="-mt-1.5 -mr-1.5 grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-raised hover:text-primary"
          >
            <X className="size-4.5" aria-hidden />
          </Radix.Close>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-border px-5 py-3.5">{footer}</footer>}
      </Radix.Content>
    </Radix.Portal>
  </Radix.Root>
);

export const Dialog: React.FC<DialogProps> = (props) => (
  <Shell
    shape="inset-x-3 top-1/2 mx-auto max-h-[calc(100dvh-24px)] max-w-md -translate-y-1/2 rounded-3xl"
    {...props}
  />
);

export const Drawer: React.FC<DialogProps> = (props) => (
  <Shell shape="inset-y-0 right-0 w-full max-w-md animate-slide-in sm:rounded-l-3xl" {...props} />
);
