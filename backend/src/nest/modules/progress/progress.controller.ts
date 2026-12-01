import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { UserRole } from "@prisma/client";
import type { Express } from "express";
import { createLessonSchema, updateLessonSchema, updateProgressSchema } from "../../../modules/progress/progress.schemas.js";
import { ProgressService } from "../../../modules/progress/progress.service.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { ZodValidationPipe } from "../../common/validation/zod-validation.pipe.js";

@Controller("api/progress")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
export class ProgressController {
  constructor(@Inject(ProgressService) private readonly service: ProgressService) {}

  @Get("lessons/course/:courseId")
  async listLessons(@Param("courseId") courseId: string, @CurrentUser() actor: AuthenticatedUser) {
    return { lessons: await this.service.listLessons(courseId, actor) };
  }

  @Post("lessons")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async createLesson(
    @CurrentUser() actor: AuthenticatedUser,
    @Body(new ZodValidationPipe(createLessonSchema)) input: Parameters<ProgressService["createLesson"]>[1],
  ) {
    return { lesson: await this.service.createLesson(actor, input) };
  }

  @Patch("lessons/:id")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async updateLesson(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateLessonSchema)) input: Parameters<ProgressService["updateLesson"]>[2],
  ) {
    return { lesson: await this.service.updateLesson(id, actor, input) };
  }

  @Delete("lessons/:id")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteLesson(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser): Promise<void> {
    await this.service.deleteLesson(id, actor);
  }

  @Post("lessons/:id/video")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor("video", {
    limits: { fileSize: 100 * 1024 * 1024 },
    fileFilter: (_request, file, callback) => callback(null, file.mimetype.startsWith("video/")),
  }))
  async uploadLessonVideo(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException("A video file is required");
    }
    return { lesson: await this.service.uploadLessonVideo(id, actor, file) };
  }

  @Get("me")
  @Roles(UserRole.USER)
  async listMyProgress(@CurrentUser() actor: AuthenticatedUser) {
    return { progress: await this.service.listMyProgress(actor) };
  }

  @Patch("lessons/:lessonId/complete")
  @Roles(UserRole.USER)
  async updateLessonProgress(
    @Param("lessonId") lessonId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateProgressSchema)) input: Parameters<ProgressService["updateLessonProgress"]>[2],
  ) {
    return {
      progress: await this.service.updateLessonProgress(lessonId, actor, input),
    };
  }
}
