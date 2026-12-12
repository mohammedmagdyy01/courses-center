import { Module } from "@nestjs/common";
import { CoursesRepository } from "./courses.repository.js";
import { CoursesService } from "./courses.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { CoursesController } from "./courses.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [CoursesController],
  providers: [
    {
      provide: CoursesRepository,
      useFactory: (prismaService: PrismaService) => new CoursesRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: CoursesService,
      useFactory: (repository: CoursesRepository) => new CoursesService(repository),
      inject: [CoursesRepository],
    },
  ],
})
export class CoursesModule {}
