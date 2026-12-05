import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard.js";
import { PasswordChangeGuard } from "../../common/auth/password-change.guard.js";
import { Roles } from "../../common/auth/roles.decorator.js";
import { RolesGuard } from "../../common/auth/roles.guard.js";
import { UsersService } from "./users.service.js";
import { PaginationQueryDto } from "../../common/dto/pagination-query.dto.js";
import { CreateTrainerDto } from "./dto/create-trainer.dto.js";
import { UpdateUserDto } from "./dto/update-user.dto.js";

@Controller("api/admin")
@UseGuards(JwtAuthGuard, PasswordChangeGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class UsersController {
  constructor(@Inject(UsersService) private readonly usersService: UsersService) {}

  @Get()
  async listUsers(@Query() query: PaginationQueryDto) {
    const result = await this.usersService.listUsers(query.page, query.pageSize, query.search);
    return {
      users: result.users,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: result.total,
        totalPages: Math.ceil(result.total / query.pageSize),
      },
    };
  }

  @Get("trainers")
  async listTrainers() {
    return { trainers: await this.usersService.listTrainers() };
  }

  @Post("trainers")
  async createTrainer(@Body() input: CreateTrainerDto) {
    return { trainer: await this.usersService.createTrainer(input) };
  }

  @Get(":id")
  async getUserById(@Param("id") id: string) {
    return { user: await this.usersService.getUserById(id) };
  }

  @Patch("trainers/:id")
  async updateTrainer(
    @Param("id") id: string,
    @Body() input: UpdateUserDto,
  ) {
    return { trainer: await this.usersService.updateTrainer(id, input) };
  }

  @Patch(":id")
  async updateUser(
    @Param("id") id: string,
    @Body() input: UpdateUserDto,
  ) {
    return { user: await this.usersService.updateUser(id, input) };
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUser(@Param("id") id: string): Promise<void> {
    await this.usersService.deleteUser(id);
  }
}
