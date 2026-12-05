import { AppError } from "../../utils/app-error.js";
import { hashPassword } from "../auth/password.js";
import { toPublicUser } from "./user.mapper.js";
import { UsersRepository } from "./users.repository.js";
import type { CreateTrainerDto } from "./dto/create-trainer.dto.js";
import type { UpdateUserDto } from "./dto/update-user.dto.js";

export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  async listUsers(page: number, pageSize: number, search: string) {
    const result = await this.repository.findMany(page, pageSize, search);
    return { users: result.users.map(toPublicUser), total: result.total };
  }

  async getUserById(id: string) {
    const user = await this.repository.findById(id);
    if (!user) {
      throw new AppError(404, "User not found");
    }
    return toPublicUser(user);
  }

  async listTrainers() {
    const trainers = await this.repository.findTrainers();
    return trainers.map(toPublicUser);
  }

  async createTrainer(input: CreateTrainerDto) {
    const existingUser = await this.repository.findByEmail(input.email);
    if (existingUser) {
      throw new AppError(409, "Email is already registered");
    }

    const trainer = await this.repository.createTrainer({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.temporaryPassword),
    });

    return toPublicUser(trainer);
  }

  async updateUser(id: string, input: UpdateUserDto) {
    try {
      const user = await this.repository.updateUser(id, input);
      return toPublicUser(user);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new AppError(404, "User not found");
      }
      throw error;
    }
  }

  async updateTrainer(id: string, input: UpdateUserDto) {
    try {
      const trainer = await this.repository.updateTrainer(id, input);
      return toPublicUser(trainer);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new AppError(404, "Trainer not found");
      }
      throw error;
    }
  }

  async deleteUser(id: string) {
    try {
      await this.repository.deleteById(id);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new AppError(404, "User not found");
      }
      if (isForeignKeyConstraintError(error)) {
        throw new AppError(409, "User cannot be deleted because they have related records");
      }
      throw error;
    }
  }
}

function isRecordNotFoundError(error: unknown): error is { code: "P2025" } {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2025";
}

function isForeignKeyConstraintError(error: unknown): error is { code: "P2003" | "P2004" } {
  return typeof error === "object" && error !== null && "code" in error && (error.code === "P2003" || error.code === "P2004");
}
