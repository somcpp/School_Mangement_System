/**
 * @file materials.schema.ts
 * @description What the browser may send for study notes.
 */
import { z } from 'zod';
import { fileLinkSchema } from '../uploads/file-link.js';

export const listNotesSchema = z.object({
  query: z.object({
    classId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    subjectId: z.string().uuid().optional(),
    /** One child of the signed-in parent. */
    studentId: z.string().uuid().optional(),
  }),
});

export const createNoteSchema = z.object({
  body: z.object({
    classId: z.string().uuid('Choose a class'),
    sectionId: z.string().uuid('Choose a section').optional(),
    subjectId: z.string().uuid('Choose a subject'),
    title: z.string().trim().min(2, 'Give the note a title').max(120, 'Keep the title under 120 letters'),
    content: z.string().trim().min(2, 'Write a few words').max(5000, 'Keep the note under 5,000 letters'),
    attachmentUrl: fileLinkSchema.optional(),
    attachmentName: z.string().trim().max(200).optional(),
  }),
});

export const noteIdSchema = z.object({ params: z.object({ id: z.string().uuid('Invalid note') }) });

export type ListNotesFilters = z.infer<typeof listNotesSchema>['query'];
export type CreateNoteInput = z.infer<typeof createNoteSchema>['body'];
