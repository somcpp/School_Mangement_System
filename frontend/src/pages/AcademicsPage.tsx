/**
 * @file AcademicsPage.tsx
 * @description Academic Structure & Curriculum Management Orchestrator.
 * Powered by TanStack Query for dynamic class and course catalog fetching.
 */

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMyClasses, useSubjects } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { academicService } from '../services/academic.service';
import {
  ClassList,
  CourseCatalog,
  CurriculumMilestones,
} from '../components/features/academics';

export const AcademicsPage: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState<'CLASSES' | 'SUBJECTS' | 'CURRICULUM'>('CLASSES');
  const [initializing, setInitializing] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: classes = [], isLoading: classesLoading } = useMyClasses();
  const { data: subjects = [], isLoading: subjectsLoading } = useSubjects();

  const handleInitStarterPack = async () => {
    setInitializing(true);
    try {
      await academicService.initializeStarterPack();
      await queryClient.invalidateQueries({ queryKey: ['classes'] });
      await queryClient.invalidateQueries({ queryKey: ['subjects'] });
      setBannerMessage('Standard CBSE Classes (1 to 10) and Core Subjects initialized!');
      setTimeout(() => setBannerMessage(null), 5000);
    } catch {
      setBannerMessage('Failed to initialize starter pack. Please try again.');
    } finally {
      setInitializing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {bannerMessage && (
        <div className="p-4 rounded-2xl bg-ok-soft border border-ok/30 text-xs font-bold text-ok">
          {bannerMessage}
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-muted">Classes, sections and the subjects each one studies.</p>
        <div className="flex items-center gap-3">
          {user?.role === 'SCHOOL_ADMIN' && !classesLoading && classes.length === 0 && (
            <button
              type="button"
              onClick={handleInitStarterPack}
              disabled={initializing}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-on-accent font-semibold text-xs hover:brightness-95 transition cursor-pointer active:scale-[0.98] disabled:opacity-50"
            >
              <span>{initializing ? 'Adding' : 'Add Classes 1 to 10 and main subjects'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 bg-surface p-1.5 rounded-3xl w-fit">
        <button
          type="button"
          onClick={() => setSelectedTab('CLASSES')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            selectedTab === 'CLASSES'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary'
          }`}
        >
          Classes &amp; Sections
        </button>
        <button
          type="button"
          onClick={() => setSelectedTab('SUBJECTS')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            selectedTab === 'SUBJECTS'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary'
          }`}
        >
          Course Catalog
        </button>
        <button
          type="button"
          onClick={() => setSelectedTab('CURRICULUM')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            selectedTab === 'CURRICULUM'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary'
          }`}
        >
          Syllabus &amp; Lesson Plans
        </button>
      </div>

      {/* Tab Panels */}
      {selectedTab === 'CLASSES' && (
        <ClassList classes={classes} isLoading={classesLoading} />
      )}

      {selectedTab === 'SUBJECTS' && (
        <CourseCatalog subjects={subjects} isLoading={subjectsLoading} />
      )}

      {selectedTab === 'CURRICULUM' && (
        <CurriculumMilestones />
      )}
    </div>
  );
};

export default AcademicsPage;
