import { User } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { AuthRepository } from "./auth.repository.js";
import { LoginInput, RegisterInput } from "./auth.schemas.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createAccessToken } from "./token.js";

export type PublicUser = Omit<User, "passwordHash">;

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

    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser;
  }

  private buildAuthResponse(user: User) {
    const { passwordHash: _passwordHash, ...publicUser } = user;

    return {
      user: publicUser satisfies PublicUser,
      accessToken: createAccessToken({ sub: user.id, role: user.role }),
    };
  }
}
