import { NotificationType, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { CoursesRepository } from "./courses.repository.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CreateCourseDto } from "./dto/create-course.dto.js";
import type { UpdateCourseDto } from "./dto/update-course.dto.js";

export type CourseActor = { sub: string; role: UserRole };

export class CoursesService {
  constructor(
    private readonly repository: CoursesRepository,
    private readonly notifications: NotificationsService,
  ) {}

  list(actor: CourseActor, page: number, pageSize: number, search: string) {
    const where = actor.role === UserRole.ADMIN
      ? {}
      : actor.role === UserRole.TRAINER
        ? { trainerId: actor.sub }
        : { isPublished: true };

    return this.repository.findMany(where, page, pageSize, search);
  }

  async getById(id: string, actor: CourseActor, trainerOwnershipError?: string) {
    const course = await this.repository.findById(id);

    if (!course || (actor.role === UserRole.USER && !course.isPublished)) {
      throw new AppError(404, "Course not found");
    }

    if (actor.role === UserRole.TRAINER && course.trainerId !== actor.sub) {
      if (trainerOwnershipError) {
        throw new AppError(403, trainerOwnershipError);
      }
      throw new AppError(404, "Course not found");
    }

    return course;
  }

  async create(actor: CourseActor, input: CreateCourseDto) {
    const trainerId = actor.role === UserRole.TRAINER ? actor.sub : input.trainerId;

    if (!trainerId) {
      throw new AppError(400, "trainerId is required for admin-created courses");
    }

    await this.ensureCategoryExists(input.categoryId);
    await this.ensureTrainerExists(trainerId);

    const pricing = getPricing(input.price, input.discountPercent);

    return this.repository.create({
      title: input.title,
      description: input.description,
      originalPrice: pricing.originalPrice,
      price: pricing.price,
      discountPercent: pricing.discountPercent,
      categoryId: input.categoryId,
      trainerId,
      isPublished: input.isPublished,
    });
  }

  async update(id: string, actor: CourseActor, input: UpdateCourseDto) {
    const course = await this.getById(id, actor, "You can only update your own courses");

    if (input.categoryId) {
      await this.ensureCategoryExists(input.categoryId);
    }

    if (input.trainerId) {
      if (actor.role !== UserRole.ADMIN) {
        throw new AppError(403, "Only admins can reassign a course");
      }
      await this.ensureTrainerExists(input.trainerId);
    }

    const pricing = input.price === undefined && input.discountPercent === undefined
      ? undefined
      : getPricing(input.price ?? Number(course.originalPrice ?? course.price), input.discountPercent ?? course.discountPercent);

    return this.repository.update(id, {
      title: input.title,
      description: input.description,
      originalPrice: pricing?.originalPrice,
      price: pricing?.price,
      discountPercent: pricing?.discountPercent,
      categoryId: input.categoryId,
      trainerId: actor.role === UserRole.ADMIN ? input.trainerId : undefined,
      isPublished: input.isPublished,
    });
  }

  async finish(id: string, actor: CourseActor) {
    if (actor.role !== UserRole.TRAINER) {
      throw new AppError(403, "Only Trainers can finish courses");
    }

    await this.getById(id, actor, "You can only finish your own courses");
    const result = await this.repository.finishCourse(id, actor.sub);

    for (const enrollment of result.completedEnrollments) {
      await this.notifications.create({
        userId: enrollment.userId,
        type: NotificationType.COURSE_COMPLETED,
        title: "Course completed",
        message: "You completed all lessons in this course.",
      });
    }

    return result.course;
  }

  async delete(id: string, actor: CourseActor) {
    await this.getById(id, actor, "You can only delete your own courses");

    await this.repository.delete(id);
  }

  private async ensureCategoryExists(id: string) {
    if (!(await this.repository.findCategoryById(id))) {
      throw new AppError(404, "Category not found");
    }
  }

  private async ensureTrainerExists(id: string) {
    if (!(await this.repository.findTrainerById(id))) {
      throw new AppError(400, "An active trainer is required");
    }
  }
}

function getPricing(originalPrice: number, discountPercent: number) {
  if (discountPercent > 50) {
    throw new AppError(400, "Discount cannot exceed 50%");
  }

  const price = Number((originalPrice * (1 - discountPercent / 100)).toFixed(2));
  return {
    originalPrice: discountPercent > 0 ? originalPrice : null,
    price,
    discountPercent,
  };
}
