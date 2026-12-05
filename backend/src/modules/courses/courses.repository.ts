import { Prisma, PrismaClient, UserRole } from "@prisma/client";
import { retrySerializableTransaction } from "../../infrastructure/prisma/prisma-transaction-retry.js";
import { AppError } from "../../utils/app-error.js";

const courseInclude = {
  category: true,
  trainer: { select: { id: true, name: true, email: true } },
} satisfies Prisma.CourseInclude;

export type CourseWithRelations = Prisma.CourseGetPayload<{
  include: typeof courseInclude;
}>;

export type CourseFinishResult = {
  course: CourseWithRelations;
  completedEnrollments: Array<{ userId: string }>;
};

export class CoursesRepository {
  constructor(private readonly database: PrismaClient) {}

  findMany(where: Prisma.CourseWhereInput, page: number, pageSize: number, search: string) {
    const searchWhere = search ? { OR: [{ title: { contains: search, mode: "insensitive" as const } }, { description: { contains: search, mode: "insensitive" as const } }] } : {};
    return Promise.all([
      this.database.course.findMany({
        where: { AND: [where, searchWhere] },
        include: courseInclude,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.database.course.count({ where: { AND: [where, searchWhere] } }),
    ]).then(([courses, total]) => ({ courses, total }));
  }

  findById(id: string): Promise<CourseWithRelations | null> {
    return this.database.course.findUnique({ where: { id }, include: courseInclude });
  }

  findCategoryById(id: string) {
    return this.database.category.findUnique({ where: { id }, select: { id: true } });
  }

  findTrainerById(id: string) {
    return this.database.user.findFirst({
      where: { id, role: UserRole.TRAINER, isActive: true },
      select: { id: true },
    });
  }

  create(data: {
    title: string;
    description?: string | null;
    originalPrice?: number | null;
    price: number;
    discountPercent?: number;
    categoryId: string;
    trainerId: string;
    isPublished?: boolean;
  }): Promise<CourseWithRelations> {
    return this.database.course.create({
      data: {
        title: data.title,
        description: data.description,
        originalPrice: data.originalPrice === null || data.originalPrice === undefined ? undefined : new Prisma.Decimal(data.originalPrice),
        price: new Prisma.Decimal(data.price),
        discountPercent: data.discountPercent ?? 0,
        isPublished: data.isPublished,
        category: { connect: { id: data.categoryId } },
        trainer: { connect: { id: data.trainerId } },
      },
      include: courseInclude,
    });
  }

  update(
    id: string,
    data: {
      title?: string;
      description?: string | null;
      price?: number;
      originalPrice?: number | null;
      discountPercent?: number;
      categoryId?: string;
      trainerId?: string;
      isPublished?: boolean;
    },
  ): Promise<CourseWithRelations> {
    const { categoryId, trainerId, price, originalPrice, discountPercent, ...fields } = data;

    return this.database.course.update({
      where: { id },
      data: {
        ...fields,
        ...(price !== undefined ? { price: new Prisma.Decimal(price) } : {}),
        ...(originalPrice !== undefined ? { originalPrice: originalPrice === null ? null : new Prisma.Decimal(originalPrice) } : {}),
        ...(discountPercent !== undefined ? { discountPercent } : {}),
        ...(categoryId ? { category: { connect: { id: categoryId } } } : {}),
        ...(trainerId ? { trainer: { connect: { id: trainerId } } } : {}),
      },
      include: courseInclude,
    });
  }

  finishCourse(id: string, trainerId: string): Promise<CourseFinishResult> {
    return retrySerializableTransaction(() =>
      this.database.$transaction(async (transaction) => {
        const course = await transaction.course.findUnique({
          where: { id },
          include: courseInclude,
        });

        if (!course || course.trainerId !== trainerId) {
          throw new AppError(404, "Course not found");
        }

        if (course.isFinished) {
          return { course, completedEnrollments: [] };
        }

        const finishedCourse = await transaction.course.update({
          where: { id },
          data: { isFinished: true },
          include: courseInclude,
        });
        const publishedLessons = await transaction.lesson.findMany({
          where: { courseId: id, isPublished: true },
          select: { id: true },
        });

        if (publishedLessons.length === 0) {
          return { course: finishedCourse, completedEnrollments: [] };
        }

        const requiredLessonIds = new Set(publishedLessons.map(({ id: lessonId }) => lessonId));
        const activeEnrollments = await transaction.enrollment.findMany({
          where: { courseId: id, status: "ACTIVE" },
          select: {
            id: true,
            userId: true,
            progress: {
              where: {
                completedAt: { not: null },
                lesson: { is: { isPublished: true } },
              },
              select: { lessonId: true },
            },
          },
        });
        const completedAt = new Date();
        const completedEnrollments: Array<{ userId: string }> = [];

        for (const enrollment of activeEnrollments) {
          const completedLessonIds = new Set(enrollment.progress.map(({ lessonId }) => lessonId));
          if (![...requiredLessonIds].every((lessonId) => completedLessonIds.has(lessonId))) {
            continue;
          }

          const transition = await transaction.enrollment.updateMany({
            where: { id: enrollment.id, status: "ACTIVE" },
            data: { status: "COMPLETED", completedAt },
          });
          if (transition.count === 1) {
            completedEnrollments.push({ userId: enrollment.userId });
          }
        }

        return { course: finishedCourse, completedEnrollments };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
    );
  }

  delete(id: string): Promise<CourseWithRelations> {
    return this.database.course.delete({ where: { id }, include: courseInclude });
  }
}
