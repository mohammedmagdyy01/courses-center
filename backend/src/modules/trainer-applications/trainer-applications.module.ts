import { Module } from "@nestjs/common";
import { TrainerApplicationsRepository } from "./trainer-applications.repository.js";
import { TrainerApplicationsService } from "./trainer-applications.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { TrainerApplicationsController } from "./trainer-applications.controller.js";
import { VideoStorageService } from "../../infrastructure/storage/video-storage.service.js";
import { TrainerApplicationDemoCleanupWorker } from "./trainer-application-demo-cleanup.worker.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [TrainerApplicationsController],
  providers: [
    VideoStorageService,
    {
      provide: TrainerApplicationsRepository,
      useFactory: (prismaService: PrismaService) => new TrainerApplicationsRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: TrainerApplicationsService,
      useFactory: (repository: TrainerApplicationsRepository, videoStorage: VideoStorageService) =>
        new TrainerApplicationsService(repository, videoStorage),
      inject: [TrainerApplicationsRepository, VideoStorageService],
    },
    TrainerApplicationDemoCleanupWorker,
  ],
})
export class TrainerApplicationsModule {}
