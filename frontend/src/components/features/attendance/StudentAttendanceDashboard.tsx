/**
 * @file StudentAttendanceDashboard.tsx
 * @description Student's own attendance from GET /attendance/student/:id: CBSE 75% compliance
 * meter, summary counts and a month-by-month history of the actual roll-call records.
 */

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CalendarX2, ChevronLeft, ChevronRight, GraduationCap, RefreshCw, ShieldCheck } from 'lucide-react';
import { useStudentAttendance } from '../../../hooks';

interface StudentAttendanceDashboardProps {
  user: any;
}

const MINIMUM = 75;

const STATUS_STYLES: Record<string, string> = {
  PRESENT:
    'bg-ok-soft border-ok/30 text-ok',
  ABSENT: 'bg-risk-soft border-risk/30 text-risk',
  LATE: 'bg-second-soft border-border text-on-second',
};
const STATUS_DOT: Record<string, string> = { PRESENT: 'bg-ok', ABSENT: 'bg-risk', LATE: 'bg-second' };

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const StudentAttendanceDashboard: React.FC<StudentAttendanceDashboardProps> = ({ user }) => {
  const studentId: string = user?.studentProfile?.id ?? '';
  const enrollment = user?.studentProfile?.enrollments?.[0];
  const query = useStudentAttendance(studentId);
  const summary = query.data?.summary;
  const totalDays = summary?.totalDays ?? 0;
  const hasRecords = totalDays > 0;
  const percentage = hasRecords ? summary!.percentage : 0;
  const safe = percentage >= MINIMUM;

  // Group the real records by month, newest month first
  const months = useMemo(() => {
    const map = new Map<string, Array<{ id: string; date: Date; status: string; reason?: string | null }>>();
    for (const r of query.data?.records ?? []) {
      const date = new Date(r.date);
      if (Number.isNaN(date.getTime())) continue;
      const key = monthKey(date);
      map.set(key, [...(map.get(key) ?? []), { id: r.id, date, status: r.status, reason: r.reason }]);
    }
    return [...map.entries()]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([key, recs]) => ({ key, records: recs.sort((x, y) => x.date.getTime() - y.date.getTime()) }));
  }, [query.data]);

  const [monthIndex, setMonthIndex] = useState(0);
  const month = months[Math.min(monthIndex, Math.max(0, months.length - 1))];
  const monthLabel = month
    ? new Date(`${month.key}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : '';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-muted">Every school day, as your class teacher recorded it. You need {MINIMUM}% for board exams.</p>
      </div>

      {query.isLoading ? (
        <div className="space-y-6" aria-busy="true">
          <div className="h-52 rounded-3xl bg-surface-raised animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 rounded-3xl bg-surface-raised animate-pulse" />
            ))}
          </div>
        </div>
      ) : query.isError ? (
        <div className="bg-surface rounded-3xl p-10 text-center">
          <AlertCircle className="w-10 h-10 mx-auto mb-3 text-risk" />
          <h3 className="text-base font-bold text-primary">Could not load your attendance</h3>
          <button
            type="button"
            onClick={() => query.refetch()}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-on-accent font-bold text-xs hover:brightness-95 transition cursor-pointer active:scale-[0.98]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      ) : !hasRecords ? (
        <div className="bg-surface rounded-3xl p-10 text-center">
          <CalendarX2 className="w-10 h-10 mx-auto mb-3 text-muted" />
          <h3 className="text-base font-bold text-primary">No attendance recorded yet</h3>
          <p className="text-sm text-secondary mt-1">Your record will appear here once your class teacher marks the roll call.</p>
        </div>
      ) : (
        <>
          {/* Compliance meter */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-second p-8 text-on-second relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
          >
            <div className="relative z-10 space-y-3 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface/60 text-xs font-semibold text-on-second">
                <ShieldCheck className="w-4 h-4 text-on-second" />
                <span>CBSE Norm Compliance Meter</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">{percentage}% Attendance</h2>
              <p className="text-xs sm:text-sm text-on-second font-medium leading-relaxed">
                {safe ? 'Meets' : 'Below'} the CBSE {MINIMUM}% requirement. You attended{' '}
                <strong className="text-on-second">{summary!.presentDays}</strong> of{' '}
                <strong className="text-on-second">{totalDays}</strong> recorded school days.
              </p>
              <div className="space-y-1.5 pt-2 max-w-md">
                <div className="flex justify-between text-xs font-bold text-on-second">
                  <span>Required: {MINIMUM}%</span>
                  <span className="text-on-second font-bold">
                    {percentage}% {safe ? '(Safe)' : '(Shortage)'}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-surface/60 overflow-hidden relative">
                  <div className="absolute top-0 bottom-0 left-[75%] w-0.5 bg-second z-10" />
                  <div
                    className={`h-full rounded-full transition duration-700 ${safe ? 'bg-ok' : 'bg-risk'}`}
                    style={{ width: `${Math.min(100, percentage)}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="relative z-10 w-36 h-36 rounded-3xl bg-surface/60 border border-border flex flex-col items-center justify-center text-center p-3 shrink-0">
              <GraduationCap className="w-9 h-9 text-on-second mb-1" />
              <span className="text-2xl font-bold">
                {summary!.presentDays} / {totalDays}
              </span>
              <span className="text-xs text-on-second font-bold mt-0.5">Days Attended</span>
            </div>
          </motion.div>

          {/* Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Recorded Days', value: totalDays, tone: 'text-primary', hint: 'Roll calls taken so far' },
              { label: 'Days Present', value: summary!.presentDays, tone: 'text-ok', hint: 'Marked present' },
              { label: 'Days Absent', value: summary!.absentDays, tone: 'text-risk', hint: 'Marked absent' },
              { label: 'Late Arrivals', value: summary!.lateDays, tone: 'text-on-second', hint: 'Marked late' },
            ].map((c) => (
              <div key={c.label} className="bg-surface rounded-3xl p-5">
                <span className="text-xs font-bold text-muted">{c.label}</span>
                <h3 className={`text-2xl font-bold mt-2 ${c.tone}`}>
                  {c.value} Day{c.value === 1 ? '' : 's'}
                </h3>
                <p className="text-xs text-muted mt-1">{c.hint}</p>
              </div>
            ))}
          </div>

          {/* Monthly history */}
          <div className="bg-surface rounded-3xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous month"
                  disabled={monthIndex >= months.length - 1}
                  onClick={() => setMonthIndex((i) => i + 1)}
                  className="p-2 rounded-xl bg-surface-raised text-secondary hover:bg-accent-soft transition disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div>
                  <h3 className="text-base font-bold text-primary">Attendance History — {monthLabel}</h3>
                  <p className="text-xs text-secondary">Days with a recorded roll call</p>
                </div>
                <button
                  type="button"
                  aria-label="Next month"
                  disabled={monthIndex === 0}
                  onClick={() => setMonthIndex((i) => Math.max(0, i - 1))}
                  className="p-2 rounded-xl bg-surface-raised text-secondary hover:bg-accent-soft transition disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-secondary">
                {Object.entries(STATUS_DOT).map(([status, dot]) => (
                  <span key={status} className="flex items-center gap-1.5">
                    <span className={`w-3 h-3 rounded-full ${dot}`} /> {status.charAt(0) + status.slice(1).toLowerCase()}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
              {(month?.records ?? []).map((rec) => (
                <div
                  key={rec.id}
                  className={`p-3.5 rounded-2xl border flex flex-col justify-between min-h-[90px] ${
                    STATUS_STYLES[rec.status] ?? 'bg-surface-raised border-border text-secondary'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-primary">
                      {rec.date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </span>
                    <span className="text-xs font-bold text-muted">
                      {rec.date.toLocaleDateString('en-IN', { weekday: 'short' })}
                    </span>
                  </div>
                  <div className="mt-2">
                    <span className="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-surface-raised">
                      {rec.status.replaceAll('_', ' ')}
                    </span>
                    {rec.reason && <span className="text-xs block mt-1 opacity-80">{rec.reason}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
