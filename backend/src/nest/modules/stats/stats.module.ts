import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../prisma/prisma.module.js";
import { StatsController } from "./stats.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [StatsController],
})
export class StatsModule {}
