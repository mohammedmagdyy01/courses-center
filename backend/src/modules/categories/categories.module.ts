import { Module } from "@nestjs/common";
import { CategoriesRepository } from "./categories.repository.js";
import { CategoriesService } from "./categories.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { CategoriesController } from "./categories.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [CategoriesController],
  providers: [
    {
      provide: CategoriesRepository,
      useFactory: (prismaService: PrismaService) => new CategoriesRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: CategoriesService,
      useFactory: (repository: CategoriesRepository) => new CategoriesService(repository),
      inject: [CategoriesRepository],
    },
  ],
})
export class CategoriesModule {}
