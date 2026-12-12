import { MiddlewareConsumer, Module, NestModule, RequestMethod } from "@nestjs/common";
import { authRateLimit, passwordResetRateLimit } from "../../common/middleware/rate-limit.js";
import { AuthRepository } from "./auth.repository.js";
import { AuthService } from "./auth.service.js";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { AuthController } from "./auth.controller.js";
import { EmailModule } from "../email/email.module.js";
import { EmailService } from "../email/email.service.js";

@Module({
  imports: [PrismaModule, EmailModule],
  controllers: [AuthController],
  providers: [
    {
      provide: AuthRepository,
      useFactory: (prismaService: PrismaService) => new AuthRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: AuthService,
      useFactory: (repository: AuthRepository, emailService: EmailService) =>
        new AuthService(repository, emailService),
      inject: [AuthRepository, EmailService],
    },
    JwtAuthGuard,
    PasswordChangeGuard,
    RolesGuard,
  ],
  exports: [AuthService, JwtAuthGuard, PasswordChangeGuard, RolesGuard],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(authRateLimit)
      .forRoutes(
        { path: "api/auth/register", method: RequestMethod.POST },
        { path: "api/auth/login", method: RequestMethod.POST },
      );
    consumer
      .apply(passwordResetRateLimit)
      .forRoutes(
        { path: "api/auth/verify-email", method: RequestMethod.POST },
        { path: "api/auth/resend-verification", method: RequestMethod.POST },
        { path: "api/auth/forgot-password", method: RequestMethod.POST },
        { path: "api/auth/reset-password", method: RequestMethod.POST },
      );
  }
}
