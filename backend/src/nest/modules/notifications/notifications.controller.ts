import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Patch, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import type { AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { NotificationsService } from "../../../modules/notifications/notifications.service.js";

@Controller("api/notifications")
@UseGuards(JwtAuthGuard, PasswordChangeGuard)
export class NotificationsController {
  constructor(@Inject(NotificationsService) private readonly notificationsService: NotificationsService) {}

  @Get()
  async list(@CurrentUser() actor: AuthenticatedUser) {
    return { notifications: await this.notificationsService.list(actor.sub) };
  }

  @Patch("read-all")
  @HttpCode(HttpStatus.NO_CONTENT)
  async markAllRead(@CurrentUser() actor: AuthenticatedUser): Promise<void> {
    await this.notificationsService.markAllRead(actor.sub);
  }

  @Patch(":id/read")
  @HttpCode(HttpStatus.NO_CONTENT)
  async markRead(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser): Promise<void> {
    await this.notificationsService.markRead(id, actor.sub);
  }
}
