import { UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { CoursesRepository } from "./courses.repository.js";
import { CreateCourseInput, UpdateCourseInput } from "./courses.schemas.js";

export type CourseActor = { sub: string; role: UserRole };

export class CoursesService {
  constructor(private readonly repository: CoursesRepository) {}

  list(actor: CourseActor, page: number, pageSize: number, search: string) {
    return this.repository.findMany(actor.role === UserRole.USER ? { isPublished: true } : {}, page, pageSize, search);
  }

  async getById(id: string, actor: CourseActor) {
    const course = await this.repository.findById(id);

    if (!course || (actor.role === UserRole.USER && !course.isPublished)) {
      throw new AppError(404, "Course not found");
    }

    return course;
  }

  async create(actor: CourseActor, input: CreateCourseInput) {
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

  async update(id: string, actor: CourseActor, input: UpdateCourseInput) {
    const course = await this.getById(id, { sub: actor.sub, role: UserRole.ADMIN });

    if (actor.role === UserRole.TRAINER && course.trainerId !== actor.sub) {
      throw new AppError(403, "You can only update your own courses");
    }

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

  async delete(id: string, actor: CourseActor) {
    const course = await this.getById(id, { sub: actor.sub, role: UserRole.ADMIN });

    if (actor.role === UserRole.TRAINER && course.trainerId !== actor.sub) {
      throw new AppError(403, "You can only delete your own courses");
    }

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
  const price = Number((originalPrice * (1 - discountPercent / 100)).toFixed(2));
  return {
    originalPrice: discountPercent > 0 ? originalPrice : null,
    price,
    discountPercent,
  };
}
