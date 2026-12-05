import { Module } from "@nestjs/common";
import { UsersRepository } from "./users.repository.js";
import { UsersService } from "./users.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { UsersController } from "./users.controller.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [UsersController],
  providers: [
    {
      provide: UsersRepository,
      useFactory: (prismaService: PrismaService) => new UsersRepository(prismaService),
      inject: [PrismaService],
    },
    {
      provide: UsersService,
      useFactory: (repository: UsersRepository) => new UsersService(repository),
      inject: [UsersRepository],
    },
  ],
})
export class UsersModule {}
