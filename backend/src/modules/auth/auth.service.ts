/**
 * @file auth.service.ts
 * @description Sign-in, session renewal, sign-out, the signed-in person's profile and password.
 */
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { comparePassword, hashPassword } from '../../utils/password.js';
import { verifyRefreshToken } from '../../utils/jwt.js';
import type { ChangePasswordInput, LoginInput } from './auth.schema.js';
import { endAllSessions, hashToken, startSession } from './session.js';

// Compared against when the email is unknown, so both failures take the same time.
const NO_SUCH_USER_HASH = '$2a$12$tp.DyO4dzqzl3YepLyenYOnrjAwSHFj7yhVekq7rsbMWQPzeJD8Ta';

export class AuthService {
  static async login(input: LoginInput, ipAddress?: string, userAgent?: string) {
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      omit: { passwordHash: false },
      include: {
        school: {
          select: { id: true, name: true, code: true, status: true, logoUrl: true },
        },
      },
    });

    // The password is checked first, so account status is shown only to its owner.
    const isMatch = await comparePassword(input.password, user?.passwordHash ?? NO_SUCH_USER_HASH);
    if (!user || !isMatch) {
      throw AppError.unauthorized('Invalid email or password');
    }
    if (user.status !== 'ACTIVE') {
      throw AppError.forbidden('Your account is currently inactive or suspended');
    }
    if (user.school?.status === 'SUSPENDED') {
      throw AppError.forbidden('Your school account is suspended. Contact administrator.');
    }

    const session = await startSession(user);

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    await prisma.auditLog.create({
      data: {
        schoolId: user.schoolId,
        userId: user.id,
        action: 'USER_LOGIN',
        entity: 'User',
        entityId: user.id,
        ipAddress,
        userAgent,
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatarUrl: user.avatarUrl,
        school: user.school,
      },
      ...session,
    };
  }

  /** Swap a refresh token for a new pair. Each refresh token works once. */
  static async refreshTokens(rawRefreshToken: string) {
    try {
      verifyRefreshToken(rawRefreshToken);
    } catch {
      throw AppError.unauthorized('Invalid refresh token');
    }

    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawRefreshToken) },
      include: { user: { include: { school: { select: { status: true } } } } },
    });
    if (!stored || stored.expiresAt < new Date()) {
      throw AppError.unauthorized('Invalid refresh token');
    }

    // Only one of two requests using the same token can change this row.
    const { count } = await prisma.refreshToken.updateMany({
      where: { id: stored.id, revoked: false },
      data: { revoked: true },
    });
    if (count === 0) throw AppError.unauthorized('Invalid refresh token');

    if (stored.user.status !== 'ACTIVE' || stored.user.school?.status === 'SUSPENDED') {
      throw AppError.unauthorized('User is no longer active');
    }
    return startSession(stored.user);
  }

  static async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) return;
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(rawRefreshToken) },
      data: { revoked: true },
    });
  }

  /**
   * Get authenticated user profile with linked sub-profiles
   */
  static async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        avatarUrl: true,
        phone: true,
        lastLoginAt: true,
        school: {
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            logoUrl: true,
            website: true,
            email: true,
            phone: true,
          },
        },
        teacherProfile: true,
        studentProfile: {
          include: {
            enrollments: {
              where: { status: 'ACTIVE' },
              include: {
                academicYear: true,
                class: true,
                section: true,
              },
            },
          },
        },
        parentProfile: {
          include: {
            students: true,
          },
        },
      },
    });

    if (!user) {
      throw AppError.notFound('User not found');
    }

    return user;
  }

  static async changePassword(userId: string, input: ChangePasswordInput) {
    const user = await prisma.user.findUnique({ where: { id: userId }, omit: { passwordHash: false } });
    if (!user) throw AppError.notFound('User not found');

    if (!(await comparePassword(input.currentPassword, user.passwordHash))) {
      throw AppError.badRequest('Current password is incorrect');
    }

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(input.newPassword) },
    });
    await endAllSessions(userId);

    return { message: 'Password updated successfully' };
  }
}
