import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { AdminInvitationsService } from "./admin-invitations.service.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { AcceptAdminInvitationDto } from "./dto/accept-admin-invitation.dto.js";
import { CreateAdminInvitationDto } from "./dto/create-admin-invitation.dto.js";

@Controller("api/admin-invitations")
export class AdminInvitationsController {
  constructor(@Inject(AdminInvitationsService) private readonly service: AdminInvitationsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async invite(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() input: CreateAdminInvitationDto,
  ) {
    return { invitation: await this.service.invite(input, actor.sub) };
  }

  @Post("accept")
  @HttpCode(HttpStatus.OK)
  async accept(
    @Body() input: AcceptAdminInvitationDto,
  ) {
    return { user: await this.service.accept(input) };
  }
}
