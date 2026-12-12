import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { TrainerApplicationStatus, UserRole } from "@prisma/client";
import type { Express } from "express";
import { AppError } from "../../utils/app-error.js";
import { getPagination } from "../../utils/pagination.js";
import { TrainerApplicationsService } from "./trainer-applications.service.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { CreateTrainerApplicationDto } from "./dto/create-trainer-application.dto.js";
import { ReviewTrainerApplicationDto } from "./dto/review-trainer-application.dto.js";
import { TrainerApplicationQueryDto } from "./dto/trainer-application-query.dto.js";
import { UpdateTrainerApplicationDto } from "./dto/update-trainer-application.dto.js";
import { SubmitTrainerApplicationDto } from "./dto/submit-trainer-application.dto.js";
import { UploadTrainerApplicationDemoDto } from "./dto/upload-trainer-application-demo.dto.js";

@Controller("api/trainer-applications")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
export class TrainerApplicationsController {
  constructor(@Inject(TrainerApplicationsService) private readonly service: TrainerApplicationsService) {}

  @Get("mine")
  @Roles(UserRole.USER)
  async getMine(@CurrentUser() actor: AuthenticatedUser) {
    return { application: await this.service.getMine(actor.sub) };
  }

  @Post()
  @Roles(UserRole.USER)
  async submit(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: CreateTrainerApplicationDto,
  ) {
    return { application: await this.service.createDraft(actor.sub, input) };
  }

  @Patch(":id")
  @Roles(UserRole.USER)
  async update(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: UpdateTrainerApplicationDto,
  ) {
    return { application: await this.service.update(id, actor.sub, input) };
  }

  @Post(":id/submit")
  @Roles(UserRole.USER)
  async submitDraft(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: SubmitTrainerApplicationDto,
  ) {
    return { application: await this.service.submit(id, actor.sub, input) };
  }

  @Post(":id/teaching-demo")
  @Roles(UserRole.USER)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor("video", {
    limits: { fileSize: 100 * 1024 * 1024 },
    fileFilter: (_request, file, callback) =>
      callback(null, ["video/mp4", "video/quicktime", "video/webm"].includes(file.mimetype)),
  }))
  async uploadTeachingDemo(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: UploadTrainerApplicationDemoDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException("An MP4, MOV, or WebM teaching demo is required");
    }
    return {
      application: await this.service.uploadTeachingDemo(id, actor.sub, input.expectedRevision, file),
    };
  }

  @Get(":id/teaching-demo")
  @Roles(UserRole.USER, UserRole.ADMIN)
  async getTeachingDemoPlayback(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.getTeachingDemoPlayback(id, actor);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  async list(@Query() query: TrainerApplicationQueryDto) {
    const status = query.status as TrainerApplicationStatus | undefined;
    if (status !== undefined && !Object.values(TrainerApplicationStatus).includes(status)) {
      throw new AppError(400, "Invalid application status");
    }
    const result = await this.service.list(status, query.page, query.pageSize);
    return {
      applications: result.applications,
      pagination: getPagination(query.page, query.pageSize, result.total),
    };
  }

  @Patch(":id/review")
  @Roles(UserRole.ADMIN)
  async review(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: ReviewTrainerApplicationDto,
  ) {
    return { application: await this.service.review(id, actor.sub, input) };
  }
}
