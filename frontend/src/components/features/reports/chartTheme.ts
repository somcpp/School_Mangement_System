/**
 * @file chartTheme.ts
 * @description Chart colours and small helpers for reports. The colours are the theme's own, so
 * charts follow the chosen theme and light or dark mode. All six themes passed a colour-blind
 * check in both modes (docs/DESIGN.md); check again if one changes.
 */

export const CHART = {
  first: 'var(--accent)',
  second: 'var(--chart-2)',
  strong: 'var(--strong)',
  gap: 'var(--surface)',
};

/** Axis labels and grid lines stay quiet. */
export const axis = {
  axisLine: false,
  tickLine: false,
  tick: { fontSize: 12, fill: 'var(--quiet)' },
} as const;
export const grid = { stroke: 'var(--line)' } as const;
export const tooltip = {
  cursor: { fill: 'var(--inset)' },
  contentStyle: {
    background: 'var(--surface)',
    border: '1px solid var(--line)',
    borderRadius: 9,
    boxShadow: 'var(--float)',
    fontSize: 12.5,
  },
  itemStyle: { color: 'var(--ink)' },
  labelStyle: { color: 'var(--heading)', fontWeight: 700, marginBottom: 2 },
} as const;

export const formatInr = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

/** Download rows as a UTF-8 CSV (values quoted, quotes escaped). */
export const downloadCsv = (filename: string, rows: Array<Array<string | number>>) => {
  const csv = rows
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 0);
};
