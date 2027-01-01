/**
 * @file ClassCard.tsx
 * @description Card representing an academic grade/class with section details and student counts.
 */

import React from 'react';
import { motion } from 'framer-motion';
import { Layers } from 'lucide-react';
import type { ClassItem, SectionItem } from '../../../types';

interface ClassCardProps {
  classItem: ClassItem;
  index: number;
}

const studentsIn = (section: SectionItem) => section._count?.enrollments ?? 0;

export const ClassCard: React.FC<ClassCardProps> = ({ classItem, index }) => {
  const sections = classItem.sections || [];
  const totalStudents = sections.reduce((acc, sec) => acc + (studentsIn(sec)), 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 8) * 0.03 }}
      className="bg-surface rounded-3xl p-6 transition"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-second flex items-center justify-center text-on-second">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-primary">{classItem.name}</h3>
            <p className="text-xs text-muted font-medium">{classItem.code || `CLS-${classItem.order || index + 1}`}</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-sm font-bold text-primary">{totalStudents}</span>
          <p className="text-xs text-muted">Total Enrolled</p>
        </div>
      </div>

      {/* Sections Breakdown */}
      <div className="space-y-2.5 mt-4">
        <p className="text-xs font-bold text-muted">
          Sections
        </p>
        {sections.length > 0 ? (
          sections.map((sec, i) => (
            <div
              key={sec.id || i}
              className="p-3 rounded-2xl bg-surface-raised border border-border flex items-center justify-between text-xs"
            >
              <div>
                <span className="font-bold text-primary">Section {sec.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-surface border border-border font-semibold text-secondary">
                  {studentsIn(sec)} students
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="p-3 rounded-2xl bg-surface-raised border border-border text-xs text-muted italic">
            No sections allotted yet.
          </div>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-border/50 flex items-center justify-between">
        <span className="text-xs text-secondary font-medium">{classItem.classSubjects?.length ?? 0} subjects</span>
      </div>
    </motion.div>
  );
};
