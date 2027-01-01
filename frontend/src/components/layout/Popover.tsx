/**
 * @file Popover.tsx
 * @description A top bar button that opens a small floating panel. Closes on Escape, on a click
 * outside and when the page changes.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';

interface PopoverProps {
  /** Read out for the button. */
  label: string;
  button: React.ReactNode;
  buttonClass?: string;
  className?: string;
  children: (close: () => void) => React.ReactNode;
}

export const squareButton =
  'relative grid size-10 shrink-0 place-items-center rounded-[10px] bg-second text-on-second transition hover:brightness-[0.96] dark:hover:brightness-110';

export const Popover: React.FC<PopoverProps> = ({ label, button, buttonClass = squareButton, className, children }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="sm:relative">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={buttonClass}
      >
        {button}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className={cn(
            'absolute inset-x-3 top-full z-30 mt-2 animate-pop rounded-2xl bg-surface p-4 shadow-float sm:inset-x-auto sm:right-0 sm:w-72',
            className
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
};
