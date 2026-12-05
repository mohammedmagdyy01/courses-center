import { Body, Controller, ForbiddenException, Get, Inject, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { EnrollmentsService } from "./enrollments.service.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { CreateEnrollmentDto } from "./dto/create-enrollment.dto.js";
import { UpdateEnrollmentDto } from "./dto/update-enrollment.dto.js";

@Controller("api/enrollments")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
export class EnrollmentsController {
  constructor(@Inject(EnrollmentsService) private readonly service: EnrollmentsService) {}

  @Get()
  async list(@CurrentUser() actor: AuthenticatedUser) {
    return { enrollments: await this.service.list(actor) };
  }

  @Get(":id")
  async getById(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) {
    return { enrollment: await this.service.getById(id, actor) };
  }

  @Post()
  @Roles(UserRole.USER)
  async create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: CreateEnrollmentDto,
  ) {
    return { enrollment: await this.service.create(actor, input) };
  }

  @Patch(":id")
  @Roles(UserRole.ADMIN, UserRole.TRAINER)
  async update(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: UpdateEnrollmentDto,
  ) {
    if (input.status !== "CANCELLED") {
      throw new ForbiddenException("Enrollment activation and completion must follow their respective workflows");
    }

    return { enrollment: await this.service.update(id, actor, input) };
  }
}
