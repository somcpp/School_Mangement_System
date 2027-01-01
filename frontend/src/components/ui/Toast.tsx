/**
 * @file Toast.tsx
 * @description A short message at the bottom of the screen. Call `toast.ok()` after the server
 * confirms something, or `toast.error(err)` to show why it refused.
 */
import React from 'react';
import { create } from 'zustand';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { errorMessage } from '../../lib/api';
import { cn } from '../../lib/utils';

interface Message {
  id: number;
  tone: 'ok' | 'error';
  text: string;
}

const useToasts = create<{ messages: Message[] }>(() => ({ messages: [] }));
let nextId = 1;

const show = (tone: Message['tone'], text: string) => {
  const id = nextId++;
  useToasts.setState((s) => ({ messages: [...s.messages.slice(-2), { id, tone, text }] }));
  setTimeout(
    () => useToasts.setState((s) => ({ messages: s.messages.filter((m) => m.id !== id) })),
    tone === 'ok' ? 4000 : 7000
  );
};

export const toast = {
  ok: (text: string) => show('ok', text),
  /** Takes a caught error or plain text. */
  error: (error: unknown, fallback?: string) => show('error', errorMessage(error, fallback)),
};

export const Toaster: React.FC = () => {
  const messages = useToasts((s) => s.messages);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-20 z-60 flex flex-col items-center gap-2 lg:bottom-6"
    >
      {messages.map((m) => (
        <p
          key={m.id}
          className={cn(
            'flex max-w-md animate-pop items-center gap-2 rounded-xl px-4 py-2.5 font-semibold shadow-float',
            m.tone === 'ok' ? 'bg-strong text-on-strong' : 'bg-risk text-on-status'
          )}
        >
          {m.tone === 'ok' ? <CircleCheck className="size-4 shrink-0" aria-hidden /> : <CircleAlert className="size-4 shrink-0" aria-hidden />}
          {m.text}
        </p>
      ))}
    </div>
  );
};
