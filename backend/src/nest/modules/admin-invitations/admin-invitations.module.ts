import { MiddlewareConsumer, Module, NestModule, RequestMethod } from "@nestjs/common";
import { passwordResetRateLimit } from "../../../middleware/rate-limit.js";
import { AdminInvitationsRepository } from "../../../modules/admin-invitations/admin-invitations.repository.js";
import { AdminInvitationsService } from "../../../modules/admin-invitations/admin-invitations.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../prisma/prisma.module.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AdminInvitationsController } from "./admin-invitations.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AdminInvitationsController],
  providers: [
    {
      provide: AdminInvitationsRepository,
      useFactory: (prismaService: PrismaService) => new AdminInvitationsRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: AdminInvitationsService,
      useFactory: (repository: AdminInvitationsRepository) => new AdminInvitationsService(repository),
      inject: [AdminInvitationsRepository],
    },
  ],
})
export class AdminInvitationsModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(passwordResetRateLimit)
      .forRoutes({ path: "api/admin-invitations/accept", method: RequestMethod.POST });
  }
}
