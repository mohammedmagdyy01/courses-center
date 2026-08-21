import { EnrollmentStatus, Prisma, PrismaClient, UserRole } from "@prisma/client";

const enrollmentInclude = {
  user: { select: { id: true, name: true, email: true } },
  course: {
    include: {
      category: true,
      trainer: { select: { id: true, name: true, email: true } },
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
    });
  }

  findById(id: string): Promise<EnrollmentWithRelations | null> {
    return this.database.enrollment.findUnique({ where: { id }, include: enrollmentInclude });
  }

  findByUserAndCourse(userId: string, courseId: string) {
    return this.database.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });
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
