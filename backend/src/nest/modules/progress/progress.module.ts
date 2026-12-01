import { Module } from "@nestjs/common";
import { ProgressRepository } from "../../../modules/progress/progress.repository.js";
import { ProgressService } from "../../../modules/progress/progress.service.js";
import { VideoStorageService } from "../../../modules/progress/video-storage.service.js";
import { NotificationsService } from "../../../modules/notifications/notifications.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { PrismaModule } from "../../prisma/prisma.module.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { ProgressController } from "./progress.controller.js";

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [ProgressController],
  providers: [
    {
      provide: ProgressRepository,
      useFactory: (prismaService: PrismaService) => new ProgressRepository(prismaService),
      inject: [PrismaService],
    },
    VideoStorageService,
    {
      provide: ProgressService,
      useFactory: (
        repository: ProgressRepository,
        notifications: NotificationsService,
        videoStorage: VideoStorageService,
      ) => new ProgressService(repository, notifications, videoStorage),
      inject: [ProgressRepository, NotificationsService, VideoStorageService],
    },
  ],
})
export class ProgressModule {}
