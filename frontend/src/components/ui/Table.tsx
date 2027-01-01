/**
 * @file Table.tsx
 * @description Table with a deep header, whole-row click, and page buttons.
 */
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Numbers and amounts sit on the right. */
  right?: boolean;
  /** Left out on a phone. */
  wideOnly?: boolean;
}

interface TableProps<T> {
  /** Read out by screen readers. */
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
}

export function Table<T>({ label, columns, rows, rowKey, onRowClick }: TableProps<T>) {
  const cellClass = (c: Column<T>) => cn('px-3 whitespace-nowrap', c.right && 'text-right', c.wideOnly && 'max-sm:hidden');
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm" aria-label={label}>
        <thead className="text-xs">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(cellClass(c), 'bg-deep py-2.5 font-semibold text-on-deep first:rounded-l-lg last:rounded-r-lg')}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              {...(onRowClick && {
                tabIndex: 0,
                onClick: () => onRowClick(row),
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key === 'Enter' && e.target === e.currentTarget) onRowClick(row);
                },
              })}
              className={cn(
                'border-b border-border last:border-0',
                onRowClick && 'cursor-pointer transition-colors hover:bg-second-soft'
              )}
            >
              {columns.map((c) => (
                <td key={c.key} className={cn(cellClass(c), 'py-2.5')}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface PagerProps {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}

export const Pager: React.FC<PagerProps> = ({ page, pageSize, total, onPage }) => {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const arrow =
    'grid size-9 place-items-center rounded-lg bg-second text-on-second disabled:bg-surface-raised disabled:text-muted';
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-xs text-muted">
      <span>
        {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total}
      </span>
      <span className="flex items-center gap-2">
        <button type="button" className={arrow} aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        Page {page} of {last}
        <button type="button" className={arrow} aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)}>
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </span>
    </nav>
  );
};
