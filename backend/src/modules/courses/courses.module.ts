import { Module } from "@nestjs/common";
import { CoursesRepository } from "./courses.repository.js";
import { CoursesService } from "./courses.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { CoursesController } from "./courses.controller.js";

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule],
  controllers: [CoursesController],
  providers: [
    {
      provide: CoursesRepository,
      useFactory: (prismaService: PrismaService) => new CoursesRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: CoursesService,
      useFactory: (repository: CoursesRepository, notifications: NotificationsService) =>
        new CoursesService(repository, notifications),
      inject: [CoursesRepository, NotificationsService],
    },
  ],
})
export class CoursesModule {}
