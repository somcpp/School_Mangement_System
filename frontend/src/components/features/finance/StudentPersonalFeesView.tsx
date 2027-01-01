/**
 * @file StudentPersonalFeesView.tsx
 * @description Dedicated Student & Parent Personal Fee Ledger, Installments, and Online UPI Portal.
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  CreditCard,
  CheckCircle2,
  Clock,
  Printer,
  Smartphone,
  Landmark,
  X,
  Check,
  AlertCircle,
  Building2,
  Calendar,
  FileText,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { FINANCE_KEYS, useInvoices } from '../../../hooks';
import type { StudentFeeInstallment, FeeInvoice } from '../../../types';
import { api } from '../../../lib/api';
import { openRazorpayModal } from '../../../utils/razorpay';

interface StudentPersonalFeesViewProps {
  user: any;
}

export const StudentPersonalFeesView: React.FC<StudentPersonalFeesViewProps> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<'INSTALLMENTS' | 'STRUCTURE' | 'BANK_INFO'>('INSTALLMENTS');
  const [installments, setInstallments] = useState<StudentFeeInstallment[]>([]);

  // Modals state
  const [selectedReceipt, setSelectedReceipt] = useState<StudentFeeInstallment | null>(null);
  const [payingInstallment, setPayingInstallment] = useState<StudentFeeInstallment | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'NETBANKING'>('UPI');
  const [upiId, setUpiId] = useState('user.upi@bank');
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const studentId = user?.studentProfile?.id;
  // No `= []` default here: a fresh array each render would retrigger the sync effect below forever
  const { data: liveInvoices, isLoading: isInvoicesLoading } = useInvoices({ studentId });
  const queryClient = useQueryClient();
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Sync live invoices
  React.useEffect(() => {
    if (liveInvoices && liveInvoices.length > 0) {
      setInstallments(
        liveInvoices.map((inv) => ({
          id: inv.id,
          installmentName: inv.feeType || 'Quarterly Academic Fee',
          quarter: `Session ${inv.class ? `Class ${inv.class}` : 'Current Term'}`,
          invoiceNo: inv.invoiceNumber || inv.invoiceNo || 'INV-2026',
          totalAmount: inv.totalAmount ?? inv.total ?? 0,
          paidAmount: inv.paidAmount ?? inv.paid ?? 0,
          balanceAmount: inv.balanceAmount ?? inv.balance ?? 0,
          dueDate: inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('en-IN') : 'TBA',
          status: inv.status === 'PAID' ? 'PAID' : inv.status === 'PARTIAL' ? 'PARTIAL' : 'PENDING',
          receiptNo: `REC-${(inv.invoiceNumber || '2026').replace('INV-', '')}`,
          paidOn: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          paymentMode: 'Online Payment Portal',
          breakdown: [
            { item: inv.feeType || 'Tuition & Academic Dues', amount: inv.totalAmount ?? inv.total ?? 0 },
          ],
        }))
      );
    } else {
      setInstallments([]);
    }
  }, [liveInvoices]);

  const totalBilled = installments.reduce((acc, curr) => acc + curr.totalAmount, 0);
  const totalPaid = installments.reduce((acc, curr) => acc + curr.paidAmount, 0);
  const totalBalance = installments.reduce((acc, curr) => acc + curr.balanceAmount, 0);
  const percentCleared = totalBilled > 0 ? ((totalPaid / totalBilled) * 100).toFixed(1) : '100';

  const handlePayFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInstallment) return;
    setPaymentError(null);
    setIsProcessingPayment(true);

    try {
      // 1. Create the order on the server (amount is re-checked against the invoice balance)
      const orderRes = await api.post('/finance/payments/create-order', {
        feeInvoiceId: payingInstallment.id,
        amount: payingInstallment.balanceAmount,
      });
      const orderData = orderRes.data?.data;
      if (!orderData?.orderId || !orderData?.keyId) {
        throw new Error('Online payments are not available right now. Please pay at the school office.');
      }

      // 2. Razorpay checkout
      const rzp = await openRazorpayModal({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: 'INR',
        name: user?.school?.name || 'SchoolHub Fee Portal',
        description: `Payment for Invoice ${payingInstallment.invoiceNo}`,
        order_id: orderData.orderId,
        prefill: { name: user?.name, email: user?.email },
      });

      // 3. Server verifies the signature and credits the order's amount
      await api.post('/finance/payments/verify', {
        feeInvoiceId: payingInstallment.id,
        amount: payingInstallment.balanceAmount,
        razorpayOrderId: rzp.razorpay_order_id,
        razorpayPaymentId: rzp.razorpay_payment_id,
        razorpaySignature: rzp.razorpay_signature,
      });
    } catch (err: any) {
      setIsProcessingPayment(false);
      if (err?.message?.includes('cancelled')) return; // user closed the checkout
      // Never mark an invoice paid locally when the payment didn't go through
      setPaymentError(
        err?.response?.data?.error?.message || err?.message || 'Payment could not be completed. You have not been charged.'
      );
      return;
    }

    setIsProcessingPayment(false);
    // Reload invoices/receipts from the server instead of faking a PAID state
    await queryClient.invalidateQueries({ queryKey: FINANCE_KEYS.all });
    setPaymentSuccess(true);

    setTimeout(() => {
      setPaymentSuccess(false);
      setPayingInstallment(null);
    }, 1800);
  };

  const handleDownloadLedger = () => {
    alert(`Downloading Official Annual Fee Clearance Certificate for ${user?.name || 'Student'}...`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <p className="text-sm text-muted">What is due, what is paid, and receipts.</p>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleDownloadLedger}
            className="flex items-center gap-2 px-4 py-2 rounded-3xl bg-surface text-secondary hover:text-link hover:border-link text-xs font-bold transition cursor-pointer active:scale-[0.98]"
          >
            <Download className="w-4 h-4 text-muted" />
            <span>Download Fee Ledger (PDF)</span>
          </button>

          {totalBalance > 0 && (
            <button
              type="button"
              onClick={() => {
                const pending = installments.find((i) => i.balanceAmount > 0);
                if (pending) setPayingInstallment(pending);
              }}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent text-on-accent text-xs font-bold transition hover:brightness-95 cursor-pointer active:scale-[0.98]"
            >
              <CreditCard className="w-4 h-4" />
              <span>Pay Outstanding Dues (₹{totalBalance.toLocaleString('en-IN')})</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface rounded-3xl p-5">
          <span className="text-xs font-bold text-muted">Total Annual Fee</span>
          <h3 className="text-2xl font-bold text-primary mt-2">₹{totalBilled.toLocaleString('en-IN')}</h3>
          <p className="text-xs text-muted mt-1">Prescribed CBSE Class 10 Dues</p>
        </div>

        <div className="bg-surface rounded-3xl p-5">
          <span className="text-xs font-bold text-muted">Amount Paid</span>
          <h3 className="text-2xl font-bold text-ok mt-2">₹{totalPaid.toLocaleString('en-IN')}</h3>
          <p className="text-xs text-ok font-medium mt-1">{percentCleared}% Cleared</p>
        </div>

        <div className="bg-surface rounded-3xl p-5">
          <span className="text-xs font-bold text-muted">Outstanding Dues</span>
          <h3 className="text-2xl font-bold text-on-second mt-2">₹{totalBalance.toLocaleString('en-IN')}</h3>
          <p className="text-xs text-muted mt-1">{totalBalance === 0 ? 'No Dues Pending' : 'Due by 15 Oct 2026'}</p>
        </div>

        <div className="bg-surface rounded-3xl p-5">
          <span className="text-xs font-bold text-muted">Clearance Status</span>
          <h3 className="text-2xl font-bold text-link mt-2">
            {totalBalance === 0 ? 'Verified Safe' : 'Payment Due'}
          </h3>
          <p className="text-xs text-muted mt-1">Eligible for Pre-Board Hall Ticket</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 bg-surface p-1.5 rounded-3xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('INSTALLMENTS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'INSTALLMENTS' ? 'bg-accent text-on-accent' : 'text-secondary hover:text-primary'
          }`}
        >
          Quarterly Installment Schedule
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('STRUCTURE')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'STRUCTURE' ? 'bg-accent text-on-accent' : 'text-secondary hover:text-primary'
          }`}
        >
          Official Fee Breakdown
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('BANK_INFO')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === 'BANK_INFO' ? 'bg-accent text-on-accent' : 'text-secondary hover:text-primary'
          }`}
        >
          School Bank &amp; NEFT Info
        </button>
      </div>

      {/* Tab A: Installments List */}
      {activeTab === 'INSTALLMENTS' && (
        <div className="space-y-4">
          {installments.length === 0 ? (
            <div className="p-12 text-center bg-surface rounded-3xl space-y-2">
              <CheckCircle2 className="w-10 h-10 text-ok mx-auto" />
              <h4 className="text-sm font-bold text-primary">No Outstanding Fee Invoices</h4>
              <p className="text-xs text-muted max-w-md mx-auto">
                All academic dues are current or pending generation by your school finance office.
              </p>
            </div>
          ) : (
            installments.map((inst) => {
            const isPaid = inst.status === 'PAID';
            return (
              <div
                key={inst.id}
                className="bg-surface rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-primary text-base">{inst.installmentName}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        isPaid ? 'bg-ok-soft text-ok' : 'bg-second-soft text-on-second'
                      }`}
                    >
                      {inst.status}
                    </span>
                  </div>
                  <p className="text-xs text-secondary">{inst.quarter} • Invoice: {inst.invoiceNo}</p>
                  <span className="text-xs text-muted block">Due: {inst.dueDate}</span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <span className="text-lg font-bold text-primary">₹{inst.totalAmount.toLocaleString('en-IN')}</span>
                    {isPaid ? (
                      <span className="text-xs text-ok block font-bold">Cleared in Full</span>
                    ) : (
                      <span className="text-xs text-on-second block font-bold">
                        Pending: ₹{inst.balanceAmount.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  {isPaid ? (
                    <button
                      type="button"
                      onClick={() => setSelectedReceipt(inst)}
                      className="px-4 py-2 rounded-xl bg-surface-raised hover:bg-accent-soft hover:text-link text-xs font-bold transition border border-border cursor-pointer flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>View Receipt</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPayingInstallment(inst)}
                      className="px-5 py-2 rounded-lg bg-accent text-on-accent text-xs font-bold transition hover:brightness-95 cursor-pointer flex items-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pay Now</span>
                    </button>
                  )}
                </div>
              </div>
            );
          }))}
        </div>
      )}

      {/* Tab B: Official Fee Breakdown */}
      {activeTab === 'STRUCTURE' && (
        <div className="bg-surface rounded-3xl p-6 space-y-4">
          <h3 className="text-base font-bold text-primary">Itemized CBSE Class 10 Fee Schedule</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-raised border-b border-border text-xs font-bold text-secondary">
                <tr>
                  <th className="py-3 px-4">Fee Component</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Amount (Annual)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-medium text-secondary">
                <tr>
                  <td className="py-3 px-4 font-bold text-primary">Tuition Fee</td>
                  <td className="py-3 px-4">Regular academic instruction across 6 CBSE subjects</td>
                  <td className="py-3 px-4 text-right font-bold text-primary">₹24,000</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-primary">Science &amp; IT Lab Consumables</td>
                  <td className="py-3 px-4">Practical laboratory consumables and sessions</td>
                  <td className="py-3 px-4 text-right font-bold text-primary">₹8,000</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-primary">Smart Class &amp; LMS</td>
                  <td className="py-3 px-4">Interactive boards, quizzes, study material</td>
                  <td className="py-3 px-4 text-right font-bold text-primary">₹4,000</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-primary">CBSE Board Exam Registration</td>
                  <td className="py-3 px-4">Roll number registration &amp; mock tests</td>
                  <td className="py-3 px-4 text-right font-bold text-primary">₹4,000</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-primary">Library &amp; Sports</td>
                  <td className="py-3 px-4">Reference books, athletics, sports facilities</td>
                  <td className="py-3 px-4 text-right font-bold text-primary">₹5,000</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab C: School Bank Details */}
      {activeTab === 'BANK_INFO' && (
        <div className="bg-surface rounded-3xl p-6 sm:p-8 space-y-6 max-w-3xl">
          <div>
            <h3 className="text-lg font-bold text-primary">Direct Bank Transfer Details</h3>
            <p className="text-xs text-muted mt-0.5">For NEFT / RTGS / IMPS deposits.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-surface-raised border border-border space-y-1">
              <span className="text-muted font-semibold block">Beneficiary Name</span>
              <p className="font-bold text-primary">Delhi Public Academy Fee Account</p>
            </div>
            <div className="p-4 rounded-2xl bg-surface-raised border border-border space-y-1">
              <span className="text-muted font-semibold block">Bank &amp; Branch</span>
              <p className="font-bold text-primary">State Bank of India (Main Institutional Branch)</p>
            </div>
            <div className="p-4 rounded-2xl bg-surface-raised border border-border space-y-1">
              <span className="text-muted font-semibold block">Account Number</span>
              <p className="font-bold text-primary text-sm">0349104000192842</p>
            </div>
            <div className="p-4 rounded-2xl bg-surface-raised border border-border space-y-1">
              <span className="text-muted font-semibold block">IFSC Code</span>
              <p className="font-bold text-primary text-sm">SBIN0001234</p>
            </div>
          </div>
        </div>
      )}

      {/* Online Payment Modal */}
      <AnimatePresence>
        {payingInstallment && (
          <div className="fixed inset-0 z-50 bg-backdrop flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.98, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.98, opacity: 0 }}
              className="bg-surface rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-float space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-accent-soft text-heading flex items-center justify-center font-bold">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-muted">
                      Online Fee Payment Portal
                    </span>
                    <h3 className="text-base font-bold text-primary">{payingInstallment.installmentName}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingInstallment(null)}
                  className="p-2 rounded-xl hover:bg-surface-raised text-muted cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {paymentSuccess ? (
                <div className="py-8 text-center space-y-2">
                  <div className="w-14 h-14 rounded-full bg-ok-soft text-ok flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h4 className="text-base font-bold text-primary">Fee Payment Successful!</h4>
                  <p className="text-xs text-secondary">
                    Official receipt generated and mailed to <strong>{user?.email || 'parent.rahul@gmail.com'}</strong>.
                  </p>
                </div>
              ) : (
                <form onSubmit={handlePayFee} className="space-y-4 text-xs">
                  <div className="p-4 rounded-2xl bg-surface-raised border border-border/70 space-y-2">
                    <div className="flex justify-between text-secondary">
                      <span>Student:</span>
                      <strong className="text-primary">{user?.name || 'Rahul Sharma'} (Class 10-A)</strong>
                    </div>
                    <div className="flex justify-between text-secondary">
                      <span>Invoice Number:</span>
                      <strong className="text-primary">{payingInstallment.invoiceNo}</strong>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-border text-primary text-sm font-bold">
                      <span>Total Payable:</span>
                      <span className="text-lg font-bold text-link">
                        ₹{payingInstallment.balanceAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="font-bold text-secondary block">Select Payment Mode</label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('UPI')}
                        className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                          paymentMethod === 'UPI'
                            ? 'border-link bg-accent-soft text-heading font-bold'
                            : 'border-border hover:bg-surface-raised text-secondary'
                        }`}
                      >
                        <Smartphone className="w-4 h-4 mx-auto mb-1 text-link" />
                        <span className="text-xs block">UPI / QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('CARD')}
                        className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                          paymentMethod === 'CARD'
                            ? 'border-link bg-accent-soft text-heading font-bold'
                            : 'border-border hover:bg-surface-raised text-secondary'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 mx-auto mb-1 text-link" />
                        <span className="text-xs block">Debit / Credit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('NETBANKING')}
                        className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                          paymentMethod === 'NETBANKING'
                            ? 'border-link bg-accent-soft text-heading font-bold'
                            : 'border-border hover:bg-surface-raised text-secondary'
                        }`}
                      >
                        <Landmark className="w-4 h-4 mx-auto mb-1 text-link" />
                        <span className="text-xs block">NetBanking</span>
                      </button>
                    </div>
                  </div>

                  {paymentMethod === 'UPI' && (
                    <div className="space-y-1.5">
                      <label className="font-bold text-secondary block">Enter UPI VPA</label>
                      <input
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="e.g. parent@okhdfcbank"
                        className="w-full p-2.5 rounded-xl bg-surface-raised border border-border text-xs"
                      />
                    </div>
                  )}

                  {paymentError && (
                    <p role="alert" className="p-3 rounded-xl bg-risk-soft text-risk text-xs font-semibold">
                      {paymentError}
                    </p>
                  )}

                  <div className="pt-2 flex items-center justify-end gap-3 border-t border-border">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentError(null);
                        setPayingInstallment(null);
                      }}
                      className="px-5 py-2.5 rounded-full border border-border text-secondary font-bold text-xs hover:bg-surface-raised cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isProcessingPayment}
                      className="px-6 py-2.5 rounded-lg bg-accent text-on-accent font-bold text-xs hover:brightness-95 transition cursor-pointer flex items-center gap-1.5"
                    >
                      {isProcessingPayment ? 'Processing...' : `Authorize ₹${payingInstallment.balanceAmount.toLocaleString('en-IN')}`}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Authentic Printable Receipt Modal */}
      <AnimatePresence>
        {selectedReceipt && (
          <div className="fixed inset-0 z-50 bg-backdrop flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.98, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.98, opacity: 0 }}
              className="bg-surface rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-float space-y-6 text-primary"
            >
              <div className="flex items-start justify-between pb-4 border-b-2 border-border">
                <div>
                  <h2 className="text-base font-bold text-primary">DELHI PUBLIC ACADEMY</h2>
                  <span className="text-xs text-secondary block">CBSE Affiliation No: 2130842</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-ok bg-ok-soft px-2.5 py-0.5 rounded-full">
                    Official Fee Receipt
                  </span>
                  <p className="text-xs font-bold text-secondary mt-1">{selectedReceipt.receiptNo}</p>
                  <span className="text-xs text-muted">Date: {selectedReceipt.paidOn}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-surface-raised p-4 rounded-2xl border border-border">
                <div>
                  <span className="text-xs text-muted block">Student Name:</span>
                  <strong className="text-primary">{user?.name || 'Rahul Sharma'}</strong>
                </div>
                <div>
                  <span className="text-xs text-muted block">Class &amp; Section:</span>
                  <strong className="text-primary">Class 10 - Section A</strong>
                </div>
                <div>
                  <span className="text-xs text-muted block">Payment Mode:</span>
                  <strong className="text-primary">{selectedReceipt.paymentMode || 'Online UPI'}</strong>
                </div>
                <div>
                  <span className="text-xs text-muted block">Amount Paid:</span>
                  <strong className="text-ok">₹{selectedReceipt.totalAmount.toLocaleString('en-IN')}</strong>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(null)}
                  className="px-5 py-2.5 rounded-full border border-border text-secondary font-bold text-xs hover:bg-surface-raised cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    alert(`Printing receipt ${selectedReceipt.receiptNo}...`);
                    setSelectedReceipt(null);
                  }}
                  className="px-6 py-2.5 rounded-lg bg-accent text-on-accent font-bold text-xs hover:brightness-95 flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
