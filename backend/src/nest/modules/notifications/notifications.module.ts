import { Module } from "@nestjs/common";
import { NotificationsRepository } from "../../../modules/notifications/notifications.repository.js";
import { NotificationsService } from "../../../modules/notifications/notifications.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../prisma/prisma.module.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { NotificationsController } from "./notifications.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [NotificationsController],
  providers: [
    {
      provide: NotificationsRepository,
      useFactory: (prismaService: PrismaService) => new NotificationsRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: NotificationsService,
      useFactory: (repository: NotificationsRepository) => new NotificationsService(repository),
      inject: [NotificationsRepository],
    },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
