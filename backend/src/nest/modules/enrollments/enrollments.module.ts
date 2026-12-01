import { Module } from "@nestjs/common";
import { EnrollmentsRepository } from "../../../modules/enrollments/enrollments.repository.js";
import { EnrollmentsService } from "../../../modules/enrollments/enrollments.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { NotificationsService } from "../../../modules/notifications/notifications.service.js";
import { PrismaModule } from "../../prisma/prisma.module.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { EnrollmentsController } from "./enrollments.controller.js";

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [EnrollmentsController],
  providers: [
    {
      provide: EnrollmentsRepository,
      useFactory: (prismaService: PrismaService) => new EnrollmentsRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: EnrollmentsService,
      useFactory: (repository: EnrollmentsRepository, notifications: NotificationsService) => (
        new EnrollmentsService(repository, notifications)
      ),
      inject: [EnrollmentsRepository, NotificationsService],
    },
  ],
})
export class EnrollmentsModule {}
