import { User } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { hashPassword } from "../auth/password.js";
import { toPublicUser } from "./user.mapper.js";
import { UsersRepository } from "./users.repository.js";
import { CreateTrainerInput, UpdateTrainerInput } from "./users.schemas.js";

export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  async listTrainers() {
    const trainers = await this.repository.findTrainers();
    return trainers.map(toPublicUser);
  }

  async createTrainer(input: CreateTrainerInput) {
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

  async updateTrainer(id: string, input: UpdateTrainerInput) {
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
}

function isRecordNotFoundError(error: unknown): error is { code: "P2025" } {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2025";
}
