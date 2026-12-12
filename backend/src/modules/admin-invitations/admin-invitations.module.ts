import { MiddlewareConsumer, Module, NestModule, RequestMethod } from "@nestjs/common";
import { passwordResetRateLimit } from "../../common/middleware/rate-limit.js";
import { AdminInvitationsRepository } from "./admin-invitations.repository.js";
import { AdminInvitationsService } from "./admin-invitations.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { AdminInvitationsController } from "./admin-invitations.controller.js";
import { EmailModule } from "../email/email.module.js";
import { EmailService } from "../email/email.service.js";

@Module({
  imports: [PrismaModule, AuthModule, EmailModule],
  controllers: [AdminInvitationsController],
  providers: [
    {
      provide: AdminInvitationsRepository,
      useFactory: (prismaService: PrismaService) => new AdminInvitationsRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: AdminInvitationsService,
      useFactory: (repository: AdminInvitationsRepository, emailService: EmailService) =>
        new AdminInvitationsService(repository, emailService),
      inject: [AdminInvitationsRepository, EmailService],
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
