/**
 * @file StudentProfileDrawer.tsx
 * @description Slide-over drawer displaying student credentials, CBSE compliance, fee status, and parent details.
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Award } from 'lucide-react';
import type { Student } from '../../../types';

interface StudentProfileDrawerProps {
  student: Student | null;
  onClose: () => void;
}

export const StudentProfileDrawer: React.FC<StudentProfileDrawerProps> = ({
  student,
  onClose,
}) => {
  const navigate = useNavigate();
  if (!student) return null;

  const attendance = student.attendanceRate ?? student.attendancePercentage;
  const feeDue = student.feeBalance;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 bg-backdrop flex items-center justify-end">
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md h-full bg-surface shadow-float p-6 sm:p-8 flex flex-col justify-between overflow-y-auto border-l border-border"
        >
          <div>
            <div className="flex items-center justify-between pb-6 border-b border-border">
              <h3 className="text-lg font-bold text-primary">Student Profile</h3>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-surface-raised text-muted cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Identity Header */}
            <div className="pt-6 pb-4 flex items-center gap-4">
              {student.avatarUrl ? (
                <img
                  src={student.avatarUrl}
                  alt={student.name}
                  className="w-16 h-16 rounded-2xl object-cover border border-border shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-second flex items-center justify-center text-on-second font-bold text-2xl shrink-0">
                  {(student.name || student.firstName || 'S').charAt(0)}
                </div>
              )}
              <div>
                <h4 className="text-base font-bold text-primary">{student.name}</h4>
                <p className="text-xs text-link font-semibold">
                  {student.class} - {student.section}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-bold text-muted">
                    Roll No: {student.rollNo || '—'}
                  </span>
                  <span className="text-xs text-muted">•</span>
                  <span className="text-xs font-bold text-muted">
                    {student.admissionNo}
                  </span>
                </div>
              </div>
            </div>

            {/* 3 Metric Pills */}
            <div className="grid grid-cols-3 gap-3 my-4">
              <div className="p-3 rounded-2xl bg-surface-raised border border-border text-center">
                <span className="text-xs font-bold text-muted block mb-0.5">ATTENDANCE</span>
                <span
                  className={`text-sm font-bold ${
                    attendance === undefined ? 'text-muted' : attendance >= 75 ? 'text-ok' : 'text-risk'
                  }`}
                >
                  {attendance === undefined ? '—' : `${attendance}%`}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-surface-raised border border-border text-center">
                <span className="text-xs font-bold text-muted block mb-0.5">FEE DUES</span>
                <span className="text-sm font-bold text-primary">
                  {feeDue == null ? '–' : `₹${feeDue.toLocaleString('en-IN')}`}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-surface-raised border border-border text-center">
                <span className="text-xs font-bold text-muted block mb-0.5">BLOOD GROUP</span>
                <span className="text-sm font-bold text-on-second">
                  {student.bloodGroup || '—'}
                </span>
              </div>
            </div>

            {/* Details List */}
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-surface-raised border border-border">
                <span className="text-muted font-bold block mb-1">Parent / Guardian</span>
                <span className="font-bold text-primary text-sm">{student.parentName || 'No parent linked'}</span>
                <span className="text-secondary block mt-0.5">{student.parentPhone || '—'}</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-surface-raised border border-border">
                <span className="text-muted font-bold block mb-1">Date of Birth</span>
                <span className="font-semibold text-primary">{student.dob || student.dateOfBirth ? new Date((student.dob || student.dateOfBirth) as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-border space-y-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/exams');
              }}
              className="w-full py-2.5 rounded-full bg-accent text-on-accent text-xs font-bold hover:brightness-95 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              View Examinations &amp; Report Card
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-full bg-surface-raised text-secondary text-xs font-bold hover:bg-surface-raised/80 transition cursor-pointer"
            >
              Close Drawer
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
