import { User } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { AuthRepository } from "./auth.repository.js";
import { ChangePasswordInput, LoginInput, RegisterInput } from "./auth.schemas.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createAccessToken } from "./token.js";
import { PublicUser, toPublicUser } from "../users/user.mapper.js";

export class AuthService {
  constructor(private readonly repository: AuthRepository) {}

  async register(input: RegisterInput) {
    const existingUser = await this.repository.findByEmail(input.email);
    if (existingUser) {
      throw new AppError(409, "Email is already registered");
    }

    const user = await this.repository.createUser({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
    });

    return this.buildAuthResponse(user);
  }

  async login(input: LoginInput) {
    const user = await this.repository.findByEmail(input.email);
    const passwordIsValid = user ? await verifyPassword(input.password, user.passwordHash) : false;

    if (!user || !passwordIsValid || !user.isActive) {
      throw new AppError(401, "Invalid email or password");
    }

    return this.buildAuthResponse(user);
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.repository.findById(userId);

    if (!user || !user.isActive) {
      throw new AppError(401, "User account is not available");
    }

    return toPublicUser(user);
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<PublicUser> {
    const user = await this.repository.findById(userId);
    const passwordIsValid = user ? await verifyPassword(input.currentPassword, user.passwordHash) : false;

    if (!user || !user.isActive || !passwordIsValid) {
      throw new AppError(400, "Current password is incorrect");
    }

    const updatedUser = await this.repository.updatePassword(
      userId,
      await hashPassword(input.newPassword),
    );
    return toPublicUser(updatedUser);
  }

  private buildAuthResponse(user: User) {
    return {
      user: toPublicUser(user),
      accessToken: createAccessToken({ sub: user.id, role: user.role }),
    };
  }
}
