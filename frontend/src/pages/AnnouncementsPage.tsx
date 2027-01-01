/**
 * @file AnnouncementsPage.tsx
 * @description Notice Board & School Circulars Orchestrator.
 * Powered by TanStack Query, typed services, and integrated file upload attachments.
 */

import React, { useState, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { useAnnouncements } from '../hooks';
import {
  NoticeFilters,
  NoticeCard,
  PublishNoticeModal,
} from '../components/features/announcements';
import { Button, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { Announcement } from '../types';


export const AnnouncementsPage: React.FC = () => {
  const { user } = useAuth();
  const canPublish = user?.role === 'SCHOOL_ADMIN' || user?.role === 'TEACHER';
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);

  // TanStack Query
  const noticesQuery = useAnnouncements();
  const { isLoading } = noticesQuery;
  const notices = useMemo(() => noticesQuery.data ?? [], [noticesQuery.data]);

  const filteredNotices = useMemo(() => {
    return notices.filter((n) => {
      const matchesSearch =
        n.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        n.content.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory =
        selectedCategory === 'ALL' ||
        n.priority === selectedCategory ||
        (n.category && n.category === selectedCategory);
      return matchesSearch && matchesCategory;
    });
  }, [notices, searchTerm, selectedCategory]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <PageHeader
        actions={
          canPublish && (
            <Button onClick={() => setIsPublishModalOpen(true)}>
              <Plus aria-hidden />
              New notice
            </Button>
          )
        }
      >
        What the school has told you.
      </PageHeader>

      {/* Filters */}
      <NoticeFilters
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
      />

      {/* Notices List */}
      {isLoading ? (
        <div className="bg-surface rounded-3xl p-12 text-center">
          <div className="w-8 h-8 border-4 border-link border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-muted font-medium">Loading school circulars...</p>
        </div>
      ) : noticesQuery.isError ? (
        <div className="bg-surface rounded-3xl p-12 text-center">
          <p className="text-sm font-bold text-primary">Could not load the notice board</p>
          <button
            type="button"
            onClick={() => noticesQuery.refetch()}
            className="mt-3 px-4 py-2 rounded-lg bg-accent text-on-accent text-xs font-bold cursor-pointer active:scale-[0.98]"
          >
            Retry
          </button>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="bg-surface rounded-3xl p-12 text-center">
          <p className="text-sm font-bold text-primary">No circulars found</p>
          <p className="text-xs text-muted mt-1">Try selecting a different filter or search term.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredNotices.map((notice, idx) => (
            <NoticeCard key={notice.id} notice={notice} index={idx} />
          ))}
        </div>
      )}

      {/* Publish Notice Modal */}
      <PublishNoticeModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
      />
    </div>
  );
};

export default AnnouncementsPage;
