import { Module } from "@nestjs/common";
import { PaymentsRepository } from "./payments.repository.js";
import { PaymentsService } from "./payments.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { VideoStorageService } from "../../infrastructure/storage/video-storage.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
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
