/**
 * @file FeeSummaryCards.tsx
 * @description Revenue summary KPI metric cards for School Finance.
 */

import React from 'react';
import type { FeeSummary } from '../../../types';

interface FeeSummaryCardsProps {
  summary?: FeeSummary;
  loading?: boolean;
}

export const FeeSummaryCards: React.FC<FeeSummaryCardsProps> = ({ summary, loading }) => {
  const totalBilled = summary?.totalBilled ?? 0;
  const totalCollected = summary?.totalCollected ?? 0;
  const totalPending = summary?.totalPending ?? 0;
  const collectionRate = summary?.collectionRate ?? (totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0);
  const totalInvoices = summary?.totalInvoices ?? 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
      <div className="bg-surface p-6 rounded-3xl">
        <span className="text-xs font-semibold text-muted block mb-1">Total Billed Fees</span>
        <p className="text-2xl font-bold text-primary">₹{totalBilled.toLocaleString('en-IN')}</p>
        <span className="text-xs font-bold text-link mt-2 inline-block">
          Across {totalInvoices} Invoices
        </span>
      </div>

      <div className="bg-surface p-6 rounded-3xl">
        <span className="text-xs font-semibold text-muted block mb-1">Total Collected</span>
        <p className="text-2xl font-bold text-ok">₹{totalCollected.toLocaleString('en-IN')}</p>
        <span className="text-xs font-bold text-ok bg-ok-soft px-2 py-0.5 rounded-full mt-2 inline-block">
          {collectionRate}% Collection Rate
        </span>
      </div>

      <div className="bg-surface p-6 rounded-3xl">
        <span className="text-xs font-semibold text-muted block mb-1">Outstanding Pending</span>
        <p className="text-2xl font-bold text-on-second">₹{totalPending.toLocaleString('en-IN')}</p>
        <span className="text-xs font-bold text-muted mt-2 inline-block">
          Due by end of term
        </span>
      </div>
    </div>
  );
};
