import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { StatsService } from "../../../modules/stats/stats.service.js";

@Controller("api/stats")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class StatsController {
  constructor(@Inject(StatsService) private readonly statsService: StatsService) {}

  @Get()
  getStats() {
    return this.statsService.getStats();
  }
}
