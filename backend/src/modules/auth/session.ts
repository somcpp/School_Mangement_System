/**
 * @file session.ts
 * @description Starting and ending sign-in sessions. Only a hash of each refresh token is saved.
 */
import crypto from 'crypto';
import type { User } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { disconnectUser } from '../../socket/socket.server.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/jwt.js';

export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export const startSession = async (user: Pick<User, 'id' | 'email' | 'role' | 'schoolId'>) => {
  const payload = { userId: user.id, email: user.email, role: user.role, schoolId: user.schoolId };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  const { exp } = verifyRefreshToken(refreshToken);

  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: new Date(exp * 1000) },
  });
  return { accessToken, refreshToken };
};

/** Signs a person out everywhere: after a password change, or when their account is suspended. */
export const endAllSessions = async (userId: string) => {
  await prisma.refreshToken.updateMany({ where: { userId, revoked: false }, data: { revoked: true } });
  disconnectUser(userId);
};
