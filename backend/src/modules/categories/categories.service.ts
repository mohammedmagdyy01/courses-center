import { AppError } from "../../utils/app-error.js";
import { CategoriesRepository } from "./categories.repository.js";
import type { CreateCategoryDto } from "./dto/create-category.dto.js";
import type { UpdateCategoryDto } from "./dto/update-category.dto.js";

export class CategoriesService {
  constructor(private readonly repository: CategoriesRepository) {}

  list() {
    return this.repository.findMany();
  }

  async getById(id: string) {
    const category = await this.repository.findById(id);

    if (!category) {
      throw new AppError(404, "Category not found");
    }

    return category;
  }

  async create(input: CreateCategoryDto) {
    if (await this.repository.findByName(input.name)) {
      throw new AppError(409, "Category name is already registered");
    }

    return this.repository.create(input.name);
  }

  async update(id: string, input: UpdateCategoryDto) {
    await this.getById(id);

    if (!input.name) {
      throw new AppError(400, "Category name is required");
    }

    const existingCategory = await this.repository.findByName(input.name);
    if (existingCategory && existingCategory.id !== id) {
      throw new AppError(409, "Category name is already registered");
    }

    try {
      return await this.repository.update(id, input.name);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new AppError(404, "Category not found");
      }
      throw error;
    }
  }

  async delete(id: string) {
    const category = await this.getById(id);

    if (category._count.courses > 0) {
      throw new AppError(409, "Category cannot be deleted while it has courses");
    }

    try {
      await this.repository.delete(id);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new AppError(404, "Category not found");
      }
      throw error;
    }
  }
}

function isRecordNotFoundError(error: unknown): error is { code: "P2025" } {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2025";
}
