/**
 * @file uploads.service.ts
 * @description Saves uploaded files with an owner, and decides who may open or delete them.
 */
import crypto from 'crypto';
import path from 'path';
import { UserRole, type StoredFile } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import type { AuthenticatedUser } from '../../types/express.js';
import { AppError } from '../../utils/apiError.js';
import { taughtClassesFilter } from '../teachers/teacher-access.js';
import { fileLink } from './file-link.js';
import { detectFileType, isImage } from './file-type.js';
import { storage } from './storage.service.js';

export interface IncomingFile {
  originalname: string;
  buffer: Buffer;
}

const AVATARS = 'avatars';
const STAFF: UserRole[] = [UserRole.SUPER_ADMIN, UserRole.SCHOOL_ADMIN, UserRole.TEACHER];

const cleanCategory = (category: unknown) =>
  String(category ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'general';

const describe = (file: StoredFile) => ({
  id: file.id,
  url: fileLink(file.id),
  filename: path.basename(file.key),
  originalName: file.originalName,
  mimetype: file.mimeType,
  size: file.size,
  category: file.category,
});

/** Work handed in by a student is opened by them, their parent, and teachers who take their class. */
const isOwnersFamilyOrTeacher = async (schoolId: string, ownerId: string, user: AuthenticatedUser) => {
  const taught = await taughtClassesFilter(schoolId, user);
  const student = await prisma.student.findFirst({
    where: {
      schoolId,
      OR: [{ userId: ownerId }, { parent: { userId: ownerId } }],
      ...(taught
        ? { enrollments: { some: { status: 'ACTIVE', ...taught } } }
        : { AND: { OR: [{ userId: user.userId }, { parent: { userId: user.userId } }] } }),
    },
    select: { id: true },
  });
  return Boolean(student);
};

const canOpen = async (file: StoredFile & { owner: { role: UserRole } }, user: AuthenticatedUser) => {
  if (file.ownerId === user.userId || user.role === UserRole.SUPER_ADMIN) return true;
  if (!file.schoolId || file.schoolId !== user.schoolId) return false;
  if (user.role === UserRole.SCHOOL_ADMIN || file.category === AVATARS) return true;
  // Worksheets, notices and other files from staff are for the school
  if (STAFF.includes(file.owner.role)) return true;
  return isOwnersFamilyOrTeacher(file.schoolId, file.ownerId, user);
};

export class UploadsService {
  static async save(file: IncomingFile, category: unknown, user: AuthenticatedUser) {
    const fileType = detectFileType(file.buffer, file.originalname);
    if (!fileType) {
      throw AppError.badRequest('This file type is not allowed. Use an image, PDF, Word, Excel or text file.');
    }

    const folder = cleanCategory(category);
    const key = `${user.schoolId ?? 'platform'}/${folder}/${crypto.randomUUID()}${fileType.extension}`;
    await storage.save(key, file.buffer, fileType.mimeType);
    try {
      const stored = await prisma.storedFile.create({
        data: {
          schoolId: user.schoolId,
          ownerId: user.userId,
          key,
          category: folder,
          originalName: file.originalname.slice(0, 200),
          mimeType: fileType.mimeType,
          size: file.buffer.length,
        },
      });
      return describe(stored);
    } catch (error) {
      await storage.remove(key).catch(() => undefined);
      throw error;
    }
  }

  static async saveAvatar(file: IncomingFile, user: AuthenticatedUser) {
    const fileType = detectFileType(file.buffer);
    if (!fileType || !isImage(fileType)) {
      throw AppError.badRequest('Profile photos must be a JPEG, PNG, WEBP or GIF image.');
    }
    const saved = await UploadsService.save(file, AVATARS, user);
    await prisma.user.update({ where: { id: user.userId }, data: { avatarUrl: saved.url } });
    return saved;
  }

  static async open(id: string, user: AuthenticatedUser) {
    const file = await prisma.storedFile.findUnique({
      where: { id },
      include: { owner: { select: { role: true } } },
    });
    if (!file || !(await canOpen(file, user))) throw AppError.notFound('File not found');

    const contents = await storage.open(file.key);
    if (!contents) throw AppError.notFound('File not found');
    return { file, contents };
  }

  static async remove(id: string, user: AuthenticatedUser) {
    const file = await prisma.storedFile.findUnique({ where: { id } });
    const isAdmin = user.role === UserRole.SCHOOL_ADMIN && file?.schoolId === user.schoolId;
    const mayDelete = file && (file.ownerId === user.userId || user.role === UserRole.SUPER_ADMIN || isAdmin);
    if (!mayDelete) throw AppError.notFound('File not found');

    await storage.remove(file.key);
    await prisma.$transaction([
      prisma.storedFile.delete({ where: { id } }),
      prisma.user.updateMany({ where: { avatarUrl: fileLink(id) }, data: { avatarUrl: null } }),
    ]);
  }
}
