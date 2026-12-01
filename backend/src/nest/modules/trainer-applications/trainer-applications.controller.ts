import { Body, Controller, Get, Inject, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { TrainerApplicationStatus, UserRole } from "@prisma/client";
import { AppError } from "../../../utils/app-error.js";
import { createTrainerApplicationSchema, reviewTrainerApplicationSchema } from "../../../modules/trainer-applications/trainer-applications.schemas.js";
import { TrainerApplicationsService } from "../../../modules/trainer-applications/trainer-applications.service.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { ZodValidationPipe } from "../../common/validation/zod-validation.pipe.js";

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
    @Body(new ZodValidationPipe(createTrainerApplicationSchema)) input: Parameters<TrainerApplicationsService["submit"]>[1],
  ) {
    return { application: await this.service.submit(actor.sub, input) };
  }

  @Get()
  @Roles(UserRole.ADMIN)
  async list(@Query("status") status?: string) {
    if (status !== undefined && !Object.values(TrainerApplicationStatus).includes(status as TrainerApplicationStatus)) {
      throw new AppError(400, "Invalid application status");
    }
    return {
      applications: await this.service.list(status as TrainerApplicationStatus | undefined),
    };
  }

  @Patch(":id/review")
  @Roles(UserRole.ADMIN)
  async review(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body(new ZodValidationPipe(reviewTrainerApplicationSchema)) input: Parameters<TrainerApplicationsService["review"]>[2],
  ) {
    return { application: await this.service.review(id, actor.sub, input) };
  }
}
