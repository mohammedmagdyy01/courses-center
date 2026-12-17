import { EnrollmentStatus, Prisma, PrismaClient, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";

const enrollmentInclude = {
  user: { select: { id: true, name: true, email: true } },
  payments: {
    where: { status: { in: ["PENDING", "REJECTED"] } },
    select: { id: true, status: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 1,
  },
  course: {
    include: {
      category: true,
      trainer: { select: { id: true, name: true, email: true } },
      lessons: {
        where: { isPublished: true },
        orderBy: { position: "asc" },
        select: { id: true, title: true, position: true, contentUrl: true, videoPublicId: true, isPublished: true },
      },
    },
  },
} satisfies Prisma.EnrollmentInclude;

export type EnrollmentWithRelations = Prisma.EnrollmentGetPayload<{
  include: typeof enrollmentInclude;
}>;

export class EnrollmentsRepository {
  constructor(private readonly database: PrismaClient) {}

  findMany(where: Prisma.EnrollmentWhereInput): Promise<EnrollmentWithRelations[]> {
    return this.database.enrollment.findMany({
      where,
      include: enrollmentInclude,
      orderBy: { enrolledAt: "desc" },
      take: 200,
    });
  }

  findById(id: string): Promise<EnrollmentWithRelations | null> {
    return this.database.enrollment.findUnique({ where: { id }, include: enrollmentInclude });
  }

  findByUserAndCourse(userId: string, courseId: string) {
    return this.database.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      include: { payments: { select: { status: true } } },
    });
  }

  reactivateRefundedEnrollment(userId: string, courseId: string): Promise<EnrollmentWithRelations | null> {
    return this.database.$transaction(async (transaction) => {
      const existing = await transaction.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        include: { payments: { select: { status: true } } },
      });
      if (!existing || existing.status !== EnrollmentStatus.CANCELLED || !existing.payments.some((payment) => payment.status === "REFUNDED")) {
        return null;
      }

      await transaction.lessonProgress.deleteMany({ where: { enrollmentId: existing.id } });
      await transaction.enrollment.update({
        where: { id: existing.id },
        data: { status: EnrollmentStatus.PENDING_PAYMENT, completedAt: null },
      });
      return transaction.enrollment.findUniqueOrThrow({ where: { id: existing.id }, include: enrollmentInclude });
    });
  }

  findUserById(id: string) {
    return this.database.user.findFirst({
      where: { id, role: UserRole.USER, isActive: true },
      select: { id: true },
    });
  }

  findPublishedCourseById(id: string) {
    return this.database.course.findFirst({
      where: { id, isPublished: true },
      select: { id: true },
    });
  }

  create(userId: string, courseId: string): Promise<EnrollmentWithRelations> {
    return this.database.enrollment.create({
      data: { userId, courseId, status: "PENDING_PAYMENT" },
      include: enrollmentInclude,
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "You are already enrolled in this course");
      }
      throw error;
    });
  }

  updateStatus(id: string, status: EnrollmentStatus) {
    return this.database.enrollment.update({
      where: { id },
      data: {
        status,
        completedAt: status === "COMPLETED" ? new Date() : null,
      },
      include: enrollmentInclude,
    });
  }
}
