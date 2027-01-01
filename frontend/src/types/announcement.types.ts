/**
 * @file announcement.types.ts
 * @description Notices as the API returns them.
 */

export type AudienceType = 'ALL' | 'STUDENTS' | 'TEACHERS' | 'PARENTS' | 'CLASS';
export type AnnouncementPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  targetAudience: AudienceType;
  targetClassId: string | null;
  targetClassName: string | null;
  priority: AnnouncementPriority;
  isPublished: boolean;
  createdAt: string;
  author?: { id: string; name: string; role: string };
}

export interface CreateAnnouncementInput {
  title: string;
  content: string;
  targetAudience: AudienceType;
  targetClassId?: string;
  priority: AnnouncementPriority;
}

/** Who it is for stays as it was once people have seen it. */
export type UpdateAnnouncementInput = Pick<CreateAnnouncementInput, 'title' | 'content' | 'priority'>;
