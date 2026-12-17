import { Module } from "@nestjs/common";
import { EnrollmentsRepository } from "./enrollments.repository.js";
import { EnrollmentsService } from "./enrollments.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { VideoStorageService } from "../../infrastructure/storage/video-storage.service.js";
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
      useFactory: (
        repository: EnrollmentsRepository,
        notifications: NotificationsService,
        videoStorage: VideoStorageService,
      ) => (
        new EnrollmentsService(repository, notifications, videoStorage)
      ),
      inject: [EnrollmentsRepository, NotificationsService, VideoStorageService],
    },
    VideoStorageService,
  ],
})
export class EnrollmentsModule {}
