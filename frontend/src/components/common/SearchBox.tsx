/**
 * @file SearchBox.tsx
 * @description The small search field and select that sit above a list.
 */
import React from 'react';
import { Search } from 'lucide-react';

const look = 'h-9 rounded-lg bg-surface-raised text-sm text-primary';

export const SearchBox: React.FC<{ label: string; value: string; onChange: (value: string) => void; placeholder: string }> = ({
  label,
  value,
  onChange,
  placeholder,
}) => (
  <span className="relative w-full sm:w-56">
    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden />
    <input
      type="search"
      aria-label={label}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`${look} w-full pr-3 pl-9`}
    />
  </span>
);

interface PickProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

export const Pick: React.FC<PickProps> = ({ label, value, onChange, options }) => (
  <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`${look} max-w-44 px-2.5`}>
    {options.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
  </select>
);
