/** Light or dark in one click, and the colour choices, for the top bar. */
import React from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { COLOURS, useTheme } from '../../context/ThemeContext';
import { Popover, squareButton } from './Popover';

/** Shows where a click leads: the moon while it is light, the sun while it is dark. */
export const DarkButton: React.FC = () => {
  const { isDark, setMode } = useTheme();
  const Icon = isDark ? Sun : Moon;
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" aria-label={label} title={label} onClick={() => setMode(isDark ? 'light' : 'dark')} className={squareButton}>
      <Icon key={label} className="size-4.5 animate-pop" aria-hidden />
    </button>
  );
};

export const ColourChoices: React.FC = () => {
  const { colour, setColour, mode, setMode, isDark } = useTheme();
  const follows = mode === 'system';
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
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
      <button
        type="button"
        role="checkbox"
        aria-checked={follows}
        onClick={() => setMode(follows ? (isDark ? 'dark' : 'light') : 'system')}
        className="mt-2 flex w-full items-center gap-2.5 rounded-lg px-1.5 py-2 text-left text-xs font-semibold hover:bg-surface-raised"
      >
        <span aria-hidden className={`grid size-5 place-items-center rounded-md ${follows ? 'bg-strong text-on-strong' : 'ring-1 ring-border-dark ring-inset'}`}>
          {follows && <Check className="size-3.5" />}
        </span>
        Light or dark like my device
      </button>
    </>
  );
};

export const ThemePicker: React.FC = () => (
  <Popover label="Colours" button={<Palette className="size-4.5" aria-hidden />}>
    {() => (
      <>
        <h2 className="mb-3 text-sm font-bold">Colours</h2>
        <ColourChoices />
      </>
    )}
  </Popover>
);
