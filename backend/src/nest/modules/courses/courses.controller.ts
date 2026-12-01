import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { paginationQuerySchema } from "../../../utils/pagination.js";
import { createCourseSchema, updateCourseSchema } from "../../../modules/courses/courses.schemas.js";
import { CoursesService } from "../../../modules/courses/courses.service.js";
import { ZodValidationPipe } from "../../common/validation/zod-validation.pipe.js";

@Controller("api/courses")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
export class CoursesController {
  constructor(@Inject(CoursesService) private readonly coursesService: CoursesService) {}

  @Get()
  async list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query(new ZodValidationPipe(paginationQuerySchema)) query: { page: number; pageSize: number; search: string },
  ) {
    const result = await this.coursesService.list(actor, query.page, query.pageSize, query.search);
    return {
      courses: result.courses,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / query.pageSize),
      },
    };
  }

  @Get(":id")
  async getById(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) {
    return { course: await this.coursesService.getById(id, actor) };
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body(new ZodValidationPipe(createCourseSchema)) input: Parameters<CoursesService["create"]>[1],
  ) {
    return { course: await this.coursesService.create(actor, input) };
  }

  @Patch(":id")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async update(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateCourseSchema)) input: Parameters<CoursesService["update"]>[2],
  ) {
    return { course: await this.coursesService.update(id, actor, input) };
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser): Promise<void> {
    await this.coursesService.delete(id, actor);
  }
}
