import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { acceptAdminInvitationSchema, createAdminInvitationSchema } from "../../../modules/admin-invitations/admin-invitations.schemas.js";
import { AdminInvitationsService } from "../../../modules/admin-invitations/admin-invitations.service.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { ZodValidationPipe } from "../../common/validation/zod-validation.pipe.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";

@Controller("api/admin-invitations")
export class AdminInvitationsController {
  constructor(@Inject(AdminInvitationsService) private readonly service: AdminInvitationsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async invite(
    @CurrentUser() actor: AuthenticatedUser,
    @Body(new ZodValidationPipe(createAdminInvitationSchema)) input: Parameters<AdminInvitationsService["invite"]>[0],
  ) {
    return { invitation: await this.service.invite(input, actor.sub) };
  }

  @Post("accept")
  @HttpCode(HttpStatus.OK)
  async accept(
    @Body(new ZodValidationPipe(acceptAdminInvitationSchema)) input: Parameters<AdminInvitationsService["accept"]>[0],
  ) {
    return { user: await this.service.accept(input) };
  }
}
