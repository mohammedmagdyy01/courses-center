import { Module } from "@nestjs/common";
import { StatsService } from "./stats.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { StatsController } from "./stats.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [StatsController],
  providers: [
    {
      provide: StatsService,
      useFactory: (prismaService: PrismaService) => new StatsService(prismaService),
      inject: [PrismaService],
    },
  ],
})
export class StatsModule {}
