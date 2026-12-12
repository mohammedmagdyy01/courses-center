import { NotificationType, Prisma, PrismaClient, UserRole } from "@prisma/client";
import { retrySerializableTransaction } from "../../infrastructure/prisma/prisma-transaction-retry.js";
import { AppError } from "../../utils/app-error.js";

const lessonInclude = {
  course: { select: { id: true, title: true, trainerId: true } },
} satisfies Prisma.LessonInclude;

export type LessonWithCourse = Prisma.LessonGetPayload<{ include: typeof lessonInclude }>;

export class ProgressRepository {
  constructor(private readonly database: PrismaClient) {}

  findLessons(courseId: string, publishedOnly: boolean) {
    return this.database.lesson.findMany({
      where: { courseId, ...(publishedOnly ? { isPublished: true } : {}) },
      include: lessonInclude,
      orderBy: { position: "asc" },
    });
  }

  findLessonById(id: string): Promise<LessonWithCourse | null> {
    return this.database.lesson.findUnique({ where: { id }, include: lessonInclude });
  }

  findCourse(id: string) {
    return this.database.course.findUnique({
      where: { id },
      select: { id: true, trainerId: true },
    });
  }

  findActiveEnrollmentForCourse(userId: string, courseId: string) {
    return this.database.enrollment.findFirst({
      where: {
        userId,
        courseId,
        status: { in: ["ACTIVE", "COMPLETED"] },
      },
      select: { id: true },
    });
  }

  findTrainer(id: string) {
    return this.database.user.findFirst({
      where: { id, role: UserRole.TRAINER, isActive: true },
      select: { id: true },
    });
  }

  createLesson(data: {
    courseId: string;
    title: string;
    description?: string | null;
    contentUrl?: string | null;
    position: number;
    isPublished?: boolean;
  }) {
    return this.database.lesson.create({ data, include: lessonInclude });
  }

  updateLesson(id: string, data: Prisma.LessonUpdateInput) {
    return this.database.lesson.update({ where: { id }, data, include: lessonInclude });
  }

  deleteLesson(id: string) {
    return this.database.lesson.delete({ where: { id } });
  }

  findEnrollmentForLesson(userId: string, lessonId: string) {
    return this.database.enrollment.findFirst({
      where: {
        userId,
        status: { in: ["ACTIVE", "COMPLETED"] },
        course: { lessons: { some: { id: lessonId, isPublished: true } } },
      },
      select: { id: true, courseId: true },
    });
  }

  findUserProgress(userId: string) {
    return this.database.enrollment.findMany({
      where: { userId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            lessons: {
              where: { isPublished: true },
              orderBy: { position: "asc" },
              select: { id: true, title: true, position: true, contentUrl: true, videoPublicId: true, isPublished: true },
            },
          },
        },
        progress: {
          where: { lesson: { is: { isPublished: true } } },
          include: {
            lesson: {
              select: { id: true, title: true, position: true, contentUrl: true, videoPublicId: true, isPublished: true },
            },
          },
        },
      },
      orderBy: { enrolledAt: "desc" },
    });
  }

  async setProgress(enrollmentId: string, lessonId: string, completed: boolean, watchedSeconds?: number) {
    return retrySerializableTransaction(() =>
      this.database.$transaction(async (transaction) => {
        const lesson = await transaction.lesson.findFirst({
          where: { id: lessonId, isPublished: true },
          select: { courseId: true, course: { select: { isFinished: true } } },
        });

        if (!lesson) {
          throw new AppError(404, "Lesson not found");
        }

        const enrollment = await transaction.enrollment.findUnique({
          where: { id: enrollmentId },
          select: { courseId: true, status: true, userId: true },
        });
        if (
          !enrollment ||
          enrollment.courseId !== lesson.courseId ||
          (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")
        ) {
          throw new AppError(403, "An active enrollment is required");
        }

        const existingProgress = await transaction.lessonProgress.findUnique({
          where: { enrollmentId_lessonId: { enrollmentId, lessonId } },
          select: { completedAt: true },
        });

        const progress = await transaction.lessonProgress.upsert({
          where: { enrollmentId_lessonId: { enrollmentId, lessonId } },
          create: { enrollmentId, lessonId, completedAt: completed ? new Date() : null, watchedSeconds: watchedSeconds ?? 0 },
          update: { completedAt: completed ? new Date() : null, ...(watchedSeconds !== undefined ? { watchedSeconds } : {}) },
        });

        const [lessonCount, completedCount] = await Promise.all([
          transaction.lesson.count({ where: { courseId: lesson.courseId, isPublished: true } }),
          transaction.lessonProgress.count({
            where: {
              enrollmentId,
              completedAt: { not: null },
              lesson: { is: { courseId: lesson.courseId, isPublished: true } },
            },
          }),
        ]);

        let newlyCompleted = false;
        if (
          lesson.course.isFinished &&
          enrollment.status === "ACTIVE" &&
          lessonCount > 0 &&
          completedCount === lessonCount
        ) {
          const transition = await transaction.enrollment.updateMany({
            where: { id: enrollmentId, status: "ACTIVE" },
            data: { status: "COMPLETED", completedAt: new Date() },
          });
          newlyCompleted = transition.count === 1;
          if (newlyCompleted) {
            await transaction.notification.create({
              data: {
                userId: enrollment.userId,
                type: NotificationType.COURSE_COMPLETED,
                title: "Course completed",
                message: "You completed all lessons in this course.",
              },
            });
          }
        }

        return {
          progress,
          lessonCount,
          completedCount,
          wasAlreadyCompleted: existingProgress?.completedAt !== null && existingProgress?.completedAt !== undefined,
          newlyCompleted,
        };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
    );
  }
}
