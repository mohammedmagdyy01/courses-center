import { EnrollmentStatus, Prisma, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { EnrollmentsRepository } from "./enrollments.repository.js";
import { CreateEnrollmentInput, UpdateEnrollmentInput } from "./enrollments.schemas.js";
import { NotificationsService } from "../notifications/notifications.service.js";

export type EnrollmentActor = { sub: string; role: UserRole };

export class EnrollmentsService {
  constructor(
    private readonly repository: EnrollmentsRepository,
    private readonly notifications: NotificationsService,
  ) {}

  list(actor: EnrollmentActor) {
    const where: Prisma.EnrollmentWhereInput =
      actor.role === UserRole.ADMIN
        ? {}
        : actor.role === UserRole.TRAINER
          ? { course: { trainerId: actor.sub } }
          : { userId: actor.sub };

    return this.repository.findMany(where).then((enrollments) => enrollments.map((enrollment) => this.hideLockedContent(enrollment)));
  }

  async getById(id: string, actor: EnrollmentActor) {
    const enrollment = await this.repository.findById(id);

    if (!enrollment || !this.canView(enrollment, actor)) {
      throw new AppError(404, "Enrollment not found");
    }

    return this.hideLockedContent(enrollment);
  }

  async create(actor: EnrollmentActor, input: CreateEnrollmentInput) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users can enroll in courses");
    }

    if (!(await this.repository.findUserById(actor.sub))) {
      throw new AppError(403, "Only active users can enroll in courses");
    }

    if (!(await this.repository.findPublishedCourseById(input.courseId))) {
      throw new AppError(404, "Published course not found");
    }

    let reactivatedEnrollment: Awaited<ReturnType<EnrollmentsRepository["reactivateRefundedEnrollment"]>> = null;
    const existingEnrollment = await this.repository.findByUserAndCourse(actor.sub, input.courseId);
    if (existingEnrollment) {
      if (existingEnrollment.status === EnrollmentStatus.CANCELLED && existingEnrollment.payments.some((payment) => payment.status === "REFUNDED")) {
        reactivatedEnrollment = await this.repository.reactivateRefundedEnrollment(actor.sub, input.courseId);
        if (!reactivatedEnrollment) throw new AppError(409, "Enrollment could not be reopened; refresh and try again");
      } else {
        throw new AppError(409, "You are already enrolled in this course");
      }
    }

    const enrollment = reactivatedEnrollment ?? await this.repository.create(actor.sub, input.courseId);

    try {
      await this.notifications.create({
        userId: enrollment.course.trainer.id,
        type: "ENROLLMENT_CREATED",
        title: "New enrollment request",
        message: `${enrollment.user.name} requested enrollment in ${enrollment.course.title}`,
      });
    } catch (error) {
      // Enrollment is the primary operation; a notification failure must not turn it into a 500.
      console.error("Failed to create enrollment notification", error);
    }

    return enrollment;
  }

  async update(id: string, actor: EnrollmentActor, input: UpdateEnrollmentInput) {
    await this.getById(id, actor);

    if (actor.role === UserRole.USER) {
      throw new AppError(403, "Users cannot update enrollment status");
    }

    return this.repository.updateStatus(id, input.status as EnrollmentStatus);
  }

  private canView(
    enrollment: Awaited<ReturnType<EnrollmentsRepository["findById"]>> extends infer T
      ? NonNullable<T>
      : never,
    actor: EnrollmentActor,
  ) {
    return (
      actor.role === UserRole.ADMIN ||
      enrollment.userId === actor.sub ||
      (actor.role === UserRole.TRAINER && enrollment.course.trainer.id === actor.sub)
    );
  }

  private hideLockedContent<T extends { status: EnrollmentStatus; course: { lessons: Array<{ contentUrl: string | null }> } }>(enrollment: T): T {
    if (enrollment.status === EnrollmentStatus.ACTIVE || enrollment.status === EnrollmentStatus.COMPLETED) return enrollment;

    return {
      ...enrollment,
      course: {
        ...enrollment.course,
        lessons: enrollment.course.lessons.map((lesson) => ({ ...lesson, contentUrl: null })),
      },
    };
  }
}
