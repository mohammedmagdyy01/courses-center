import { PrismaClient, User, UserRole } from "@prisma/client";

export class UsersRepository {
  constructor(private readonly database: PrismaClient) {}

  findMany(page: number, pageSize: number, search: string) {
    const where = search ? { OR: [{ name: { contains: search, mode: "insensitive" as const } }, { email: { contains: search, mode: "insensitive" as const } }] } : {};
    return Promise.all([
      this.database.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      this.database.user.count({ where }),
    ]).then(([users, total]) => ({ users, total }));
  }

  findById(id: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { email } });
  }

  findTrainers(): Promise<User[]> {
    return this.database.user.findMany({
      where: { role: UserRole.TRAINER },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  }

  createTrainer(data: Pick<User, "name" | "email" | "passwordHash">): Promise<User> {
    return this.database.user.create({
      data: { ...data, role: UserRole.TRAINER, mustChangePassword: true },
    });
  }

  updateUser(id: string, data: Partial<Pick<User, "name" | "email" | "role" | "isActive">>): Promise<User> {
    return this.database.user.update({ where: { id }, data });
  }

  updateTrainer(id: string, data: Partial<Pick<User, "name" | "isActive">>): Promise<User> {
    return this.database.user.update({ where: { id, role: UserRole.TRAINER }, data });
  }

  deleteById(id: string): Promise<User> {
    return this.database.user.delete({ where: { id } });
  }
}
