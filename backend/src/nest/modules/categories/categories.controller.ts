import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { createCategorySchema, updateCategorySchema } from "../../../modules/categories/categories.schemas.js";
import { CategoriesService } from "../../../modules/categories/categories.service.js";
import { ZodValidationPipe } from "../../common/validation/zod-validation.pipe.js";

@Controller("api/categories")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
export class CategoriesController {
  constructor(@Inject(CategoriesService) private readonly categoriesService: CategoriesService) {}

  @Get()
  async list() {
    return { categories: await this.categoriesService.list() };
  }

  @Get(":id")
  async getById(@Param("id") id: string) {
    return { category: await this.categoriesService.getById(id) };
  }

  @Post()
  @Roles(UserRole.ADMIN)
  async create(@Body(new ZodValidationPipe(createCategorySchema)) input: Parameters<CategoriesService["create"]>[0]) {
    return { category: await this.categoriesService.create(input) };
  }

  @Patch(":id")
  @Roles(UserRole.ADMIN)
  async update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) input: Parameters<CategoriesService["update"]>[1],
  ) {
    return { category: await this.categoriesService.update(id, input) };
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param("id") id: string): Promise<void> {
    await this.categoriesService.delete(id);
  }
}
