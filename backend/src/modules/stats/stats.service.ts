import { UserRole, type PrismaClient } from "@prisma/client";

export class StatsService {
  constructor(private readonly prisma: PrismaClient) {}

  async getStats() {
    const [learners, courses, trainers, reviewedPayments] = await Promise.all([
      this.prisma.user.count({ where: { role: UserRole.USER, isActive: true } }),
      this.prisma.course.count({ where: { isPublished: true } }),
      this.prisma.user.count({ where: { role: UserRole.TRAINER, isActive: true } }),
      this.prisma.payment.findMany({
        where: { reviewedAt: { not: null } },
        select: { createdAt: true, reviewedAt: true },
      }),
    ]);

    const averageApprovalHours = reviewedPayments.length
      ? reviewedPayments.reduce((total, payment) => (
        total + ((payment.reviewedAt!.getTime() - payment.createdAt.getTime()) / 3_600_000)
      ), 0) / reviewedPayments.length
      : null;

    return {
      learners,
      courses,
      trainers,
      approvalHours: averageApprovalHours === null ? null : Math.max(0, Math.round(averageApprovalHours)),
    };
  }
}
