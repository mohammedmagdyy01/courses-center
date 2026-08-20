import { PrismaClient, User, UserRole } from "@prisma/client";

export class UsersRepository {
  constructor(private readonly database: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { email } });
  }

  findTrainers(): Promise<User[]> {
    return this.database.user.findMany({
      where: { role: UserRole.TRAINER },
      orderBy: { createdAt: "desc" },
    });
  }

  createTrainer(data: Pick<User, "name" | "email" | "passwordHash">): Promise<User> {
    return this.database.user.create({
      data: { ...data, role: UserRole.TRAINER, mustChangePassword: true },
    });
  }

  updateTrainer(id: string, data: Partial<Pick<User, "name" | "isActive">>): Promise<User> {
    return this.database.user.update({ where: { id, role: UserRole.TRAINER }, data });
  }
}
