import { UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { ProgressRepository, LessonWithCourse } from "./progress.repository.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import {
  CreateLessonInput,
  UpdateLessonInput,
  UpdateProgressInput,
} from "./progress.schemas.js";

export type ProgressActor = { sub: string; role: UserRole };

export class ProgressService {
  constructor(
    private readonly repository: ProgressRepository,
    private readonly notifications: NotificationsService,
  ) {}

  async listLessons(courseId: string, actor: ProgressActor) {
    await this.ensureCourseExists(courseId);
    return this.repository.findLessons(courseId, actor.role === UserRole.USER);
  }

  async createLesson(actor: ProgressActor, input: CreateLessonInput) {
    const course = await this.ensureCourseExists(input.courseId);
    this.ensureCourseManager(actor, course.trainerId);
    return this.repository.createLesson(input);
  }

  async updateLesson(id: string, actor: ProgressActor, input: UpdateLessonInput) {
    const lesson = await this.ensureLessonExists(id);
    this.ensureCourseManager(actor, lesson.course.trainerId);
    return this.repository.updateLesson(id, input);
  }

  async deleteLesson(id: string, actor: ProgressActor) {
    const lesson = await this.ensureLessonExists(id);
    this.ensureCourseManager(actor, lesson.course.trainerId);
    await this.repository.deleteLesson(id);
  }

  listMyProgress(actor: ProgressActor) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users have learning progress");
    }
    return this.repository.findUserProgress(actor.sub);
  }

  async updateLessonProgress(
    lessonId: string,
    actor: ProgressActor,
    input: UpdateProgressInput,
  ) {
    if (actor.role !== UserRole.USER) {
      throw new AppError(403, "Only users can update learning progress");
    }

    const enrollment = await this.repository.findEnrollmentForLesson(actor.sub, lessonId);
    if (!enrollment) {
      throw new AppError(403, "An active enrollment is required");
    }

    const result = await this.repository.setProgress(enrollment.id, lessonId, input.completed);
    const progressPercentage = result.lessonCount
      ? Math.round((result.completedCount / result.lessonCount) * 100)
      : 0;

    if (progressPercentage === 100 && input.completed && !result.wasAlreadyCompleted) {
      await this.notifications.create({
        userId: actor.sub,
        type: "COURSE_COMPLETED",
        title: "Course completed",
        message: "You completed all lessons in this course.",
      });
    }

    return { ...result, progressPercentage };
  }

  private async ensureCourseExists(id: string) {
    const course = await this.repository.findCourse(id);
    if (!course) {
      throw new AppError(404, "Course not found");
    }
    return course;
  }

  private async ensureLessonExists(id: string): Promise<LessonWithCourse> {
    const lesson = await this.repository.findLessonById(id);
    if (!lesson) {
      throw new AppError(404, "Lesson not found");
    }
    return lesson;
  }

  private ensureCourseManager(actor: ProgressActor, trainerId: string) {
    if (actor.role !== UserRole.ADMIN && (actor.role !== UserRole.TRAINER || actor.sub !== trainerId)) {
      throw new AppError(403, "You do not have permission to manage this course");
    }
  }
}
