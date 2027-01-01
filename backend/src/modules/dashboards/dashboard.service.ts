/**
 * @file dashboard.service.ts
 * @description The platform admin's home: how many schools there are and which ones need a look.
 */

import { prisma } from '../../db/prisma.js';
import { schoolConcern } from '../schools/school-attention.js';

export class DashboardService {
  static async getSuperAdminDashboard() {
    const [schools, students, teachers] = await Promise.all([
      prisma.school.findMany({
        select: {
          id: true,
          name: true,
          code: true,
          status: true,
          maxStudents: true,
          createdAt: true,
          _count: { select: { students: { where: { status: 'ACTIVE' } } } },
          subscriptions: { take: 1, orderBy: { createdAt: 'desc' }, select: { plan: true, endDate: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.student.count({ where: { status: 'ACTIVE' } }),
      prisma.teacher.count(),
    ]);

    const plans = new Map<string, number>();
    const attention = [];
    for (const school of schools) {
      const subscription = school.subscriptions[0];
      if (subscription) plans.set(subscription.plan, (plans.get(subscription.plan) ?? 0) + 1);
      const concern = schoolConcern({
        status: school.status,
        students: school._count.students,
        maxStudents: school.maxStudents,
        planEndsAt: subscription?.endDate ?? null,
      });
      if (concern) attention.push({ schoolId: school.id, name: school.name, ...concern });
    }

    const withStatus = (status: string) => schools.filter((s) => s.status === status).length;
    return {
      stats: {
        schools: schools.length,
        active: withStatus('ACTIVE'),
        trial: withStatus('TRIAL'),
        suspended: withStatus('SUSPENDED'),
        students,
        teachers,
      },
      attention: attention.sort((a, b) => a.rank - b.rank).slice(0, 20),
      attentionCount: attention.length,
      plans: [...plans].map(([plan, count]) => ({ plan, count })),
      newest: schools.slice(0, 5).map(({ id, name, code, createdAt }) => ({ id, name, code, createdAt })),
    };
  }
}
