/** The colour and light or dark choices, opened from the top bar. */
import React from 'react';
import { Palette } from 'lucide-react';
import { COLOURS, useTheme, type Mode } from '../../context/ThemeContext';
import { Tabs } from '../ui/Tabs';
import { Popover } from './Popover';

const MODES: { value: Mode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'As device' },
];

export const ThemePicker: React.FC = () => {
  const { colour, setColour, mode, setMode } = useTheme();
  return (
    <Popover label="Colours" button={<Palette className="size-4.5" aria-hidden />}>
      {() => (
        <>
          <h2 className="text-sm font-bold">Colours</h2>
          <div className="my-3 grid grid-cols-3 gap-2">
            {COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                data-theme={c}
                aria-pressed={c === colour}
                onClick={() => setColour(c)}
                className="rounded-xl p-1.5 text-center text-xs font-semibold capitalize ring-1 ring-border ring-inset hover:bg-surface-raised aria-pressed:ring-2 aria-pressed:ring-heading"
              >
                <span aria-hidden className="mb-1 flex h-7 overflow-hidden rounded-md">
                  <i className="flex-2" style={{ background: 'var(--t-accent)' }} />
                  <i className="flex-1" style={{ background: 'var(--t-second)' }} />
                  <i className="flex-1" style={{ background: 'var(--t-dark)' }} />
                </span>
                {c}
              </button>
            ))}
          </div>
          <Tabs label="Light or dark" value={mode} onChange={setMode} options={MODES} className="w-full [&>button]:flex-1" />
        </>
      )}
    </Popover>
  );
};
