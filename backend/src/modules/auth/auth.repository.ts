import { PrismaClient, User } from "@prisma/client";

export class AuthRepository {
  constructor(private readonly database: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { email } });
  }

  createUser(data: Pick<User, "name" | "email" | "passwordHash">): Promise<User> {
    return this.database.user.create({ data });
  }
}
