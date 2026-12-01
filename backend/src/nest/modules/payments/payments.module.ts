import { Module } from "@nestjs/common";
import { PaymentsRepository } from "../../../modules/payments/payments.repository.js";
import { PaymentsService } from "../../../modules/payments/payments.service.js";
import { NotificationsService } from "../../../modules/notifications/notifications.service.js";
import { VideoStorageService } from "../../../modules/progress/video-storage.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { PrismaModule } from "../../prisma/prisma.module.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { PaymentsController } from "./payments.controller.js";

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [PaymentsController],
  providers: [
    {
      provide: PaymentsRepository,
      useFactory: (prismaService: PrismaService) => new PaymentsRepository(prismaService),
      inject: [PrismaService],
    },
    VideoStorageService,
    {
      provide: PaymentsService,
      useFactory: (
        repository: PaymentsRepository,
        notifications: NotificationsService,
        videoStorage: VideoStorageService,
      ) => new PaymentsService(repository, notifications, videoStorage),
      inject: [PaymentsRepository, NotificationsService, VideoStorageService],
    },
  ],
})
export class PaymentsModule {}
