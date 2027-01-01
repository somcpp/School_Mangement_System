/**
 * @file file-link.ts
 * @description The address of an uploaded file, and the check for links sent by the browser.
 */
import { z } from 'zod';
import { env } from '../../config/env.js';

const FILES_PATH = `${env.API_PREFIX}/uploads/files/`;

export const fileLink = (id: string) => `${FILES_PATH}${id}`;

const isSafeLink = (value: string) => {
  if (value.startsWith(FILES_PATH)) return z.string().uuid().safeParse(value.slice(FILES_PATH.length)).success;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** One of our files, or an ordinary web address. Anything else, such as `javascript:`, is refused. */
export const fileLinkSchema = z.string().max(2000).refine(isSafeLink, 'Invalid file link');
