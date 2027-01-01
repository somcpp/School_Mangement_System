/**
 * @file DailyRollCallSheet.tsx
 * @description Interactive Roll Call Puncher with 1-click 'Mark All Present' and live status pills.
 */

import React, { useState } from 'react';
import { Save, Check, CheckCircle2 } from 'lucide-react';
import { useSubmitAttendance } from '../../../hooks';
import type { StudentRosterItem, AttendanceStatus } from '../../../types';
import { toast } from '../../ui';

interface DailyRollCallSheetProps {
  /** The whole class. This is what gets saved. */
  roster: StudentRosterItem[];
  /** The students matching the search. */
  visibleRoster: StudentRosterItem[];
  setRoster: React.Dispatch<React.SetStateAction<StudentRosterItem[]>>;
  selectedDate: string;
  classId: string;
  sectionId: string;
  academicYearId: string;
}

export const DailyRollCallSheet: React.FC<DailyRollCallSheetProps> = ({
  roster,
  visibleRoster,
  setRoster,
  selectedDate,
  classId,
  sectionId,
  academicYearId,
}) => {
  const [saveSuccess, setSaveSuccess] = useState(false);
  const { mutate: submitAttendance, isPending: isSaving } = useSubmitAttendance();

  // 1-Click Action: Mark All Present
  const handleMarkAllPresent = () => {
    setRoster(roster.map((s) => ({ ...s, status: 'PRESENT', reason: undefined })));
  };

  // Change individual student status (PRESENT, ABSENT, LATE)
  const handleStatusChange = (id: string, status: AttendanceStatus) => {
    setRoster(
      roster.map((s) => (s.id === id ? { ...s, status, reason: status === 'PRESENT' ? undefined : s.reason } : s))
    );
  };

  // Update absence reason
  const handleReasonChange = (id: string, reason: string) => {
    setRoster(roster.map((s) => (s.id === id ? { ...s, reason } : s)));
  };

  const handleSave = () => {
    if (!classId || !sectionId || !academicYearId) {
      toast.error('Please select an active Class, Section, and Academic Year.');
      return;
    }

    submitAttendance(
      {
        date: selectedDate,
        academicYearId,
        classId,
        sectionId,
        records: roster.map((r) => ({
          studentId: r.id,
          status: r.status,
          reason: r.reason || undefined,
        })),
      },
      {
        onSuccess: () => {
          setSaveSuccess(true);
          setTimeout(() => setSaveSuccess(false), 3500);
        },
        onError: (err: any) => {
          toast.error(err, 'Failed to save attendance records.');
        },
      }
    );
  };

  return (
    <div className="bg-surface rounded-3xl overflow-hidden">
      {/* Table Header Action Bar */}
      <div className="p-5 border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-surface-raised/40">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-secondary">Quick Actions:</span>
          <button
            type="button"
            onClick={handleMarkAllPresent}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-ok-soft text-ok hover:bg-ok text-xs font-bold transition cursor-pointer"
          >
            <span>Mark All Present</span>
          </button>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          {saveSuccess && (
            <span className="text-xs font-bold text-ok flex items-center gap-1 animate-fade-in">
              <CheckCircle2 className="w-4 h-4" /> Attendance Saved &amp; Audited!
            </span>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || roster.length === 0}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-accent text-on-accent text-xs font-bold hover:brightness-95 transition cursor-pointer active:scale-[0.98] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Auditing...' : 'Save Attendance Records'}</span>
          </button>
        </div>
      </div>

      {/* Roster Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-raised/70 border-b border-border text-xs font-bold text-muted">
            <tr>
              <th className="py-3 px-5">Roll #</th>
              <th className="py-3 px-5">Student Name</th>
              <th className="py-3 px-5">Admission ID</th>
              <th className="py-3 px-5 text-center">Status (P / A / L)</th>
              <th className="py-3 px-5">Absence Remarks / Parent Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-medium text-secondary">
            {visibleRoster.map((student) => {
              const isPresent = student.status === 'PRESENT';
              const isAbsent = student.status === 'ABSENT';
              const isLate = student.status === 'LATE';

              return (
                <tr key={student.id} className="hover:bg-surface-raised/60 transition-colors">
                  <td className="py-3 px-5 font-bold text-primary">{student.rollNo || '—'}</td>
                  <td className="py-3 px-5 font-bold text-primary">{student.name}</td>
                  <td className="py-3 px-5 text-muted">{student.admissionNo}</td>
                  <td className="py-3 px-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStatusChange(student.id, 'PRESENT')}
                        className={`w-8 h-8 rounded-xl font-bold text-xs transition cursor-pointer ${
                          isPresent
                            ? 'bg-ok text-on-status scale-105'
                            : 'bg-surface-raised text-muted hover:bg-ok-soft'
                        }`}
                      >
                        P
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(student.id, 'ABSENT')}
                        className={`w-8 h-8 rounded-xl font-bold text-xs transition cursor-pointer ${
                          isAbsent
                            ? 'bg-risk text-on-status scale-105'
                            : 'bg-surface-raised text-muted hover:bg-risk-soft'
                        }`}
                      >
                        A
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(student.id, 'LATE')}
                        className={`w-8 h-8 rounded-xl font-bold text-xs transition cursor-pointer ${
                          isLate
                            ? 'bg-second text-on-second scale-105'
                            : 'bg-surface-raised text-muted hover:bg-second-soft'
                        }`}
                      >
                        L
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-5">
                    <input
                      type="text"
                      placeholder={isAbsent || isLate ? 'Enter absence reason...' : 'No remarks'}
                      value={student.reason || ''}
                      onChange={(e) => handleReasonChange(student.id, e.target.value)}
                      disabled={isPresent}
                      className={`w-full max-w-xs px-3 py-1.5 rounded-xl border text-xs transition ${
                        isPresent
                          ? 'bg-transparent border-transparent text-muted cursor-not-allowed'
                          : 'bg-surface-raised border-border text-primary'
                      }`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
