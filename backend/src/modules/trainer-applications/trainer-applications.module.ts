import { Module } from "@nestjs/common";
import { TrainerApplicationsRepository } from "./trainer-applications.repository.js";
import { TrainerApplicationsService } from "./trainer-applications.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { TrainerApplicationsController } from "./trainer-applications.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [TrainerApplicationsController],
  providers: [
    {
      provide: TrainerApplicationsRepository,
      useFactory: (prismaService: PrismaService) => new TrainerApplicationsRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: TrainerApplicationsService,
      useFactory: (repository: TrainerApplicationsRepository) => new TrainerApplicationsService(repository),
      inject: [TrainerApplicationsRepository],
    },
  ],
})
export class TrainerApplicationsModule {}
