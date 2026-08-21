import { PrismaClient, User } from "@prisma/client";

export class AuthRepository {
  constructor(private readonly database: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { id } });
  }

  createUser(
    data: Pick<User, "name" | "email" | "passwordHash"> & Partial<Pick<User, "mustChangePassword" | "role">>,
  ): Promise<User> {
    return this.database.user.create({ data });
  }

  updatePassword(id: string, passwordHash: string): Promise<User> {
    return this.database.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: false },
    });
  }
}
