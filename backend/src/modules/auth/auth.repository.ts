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
    data: Pick<User, "name" | "email" | "passwordHash"> & Partial<Pick<User, "mustChangePassword" | "role" | "emailVerified">>,
  ): Promise<User> {
    return this.database.user.create({ data });
  }

  markEmailVerified(id: string): Promise<User> {
    return this.database.user.update({ where: { id }, data: { emailVerified: true } });
  }

  deleteEmailVerificationCodes(userId: string) {
    return this.database.emailVerificationCode.deleteMany({ where: { userId } });
  }

  createEmailVerificationCode(data: { userId: string; codeHash: string; expiresAt: Date }) {
    return this.database.emailVerificationCode.create({ data });
  }

  findEmailVerificationCode(userId: string) {
    return this.database.emailVerificationCode.findFirst({
      where: { userId, usedAt: null },
      orderBy: { createdAt: "desc" },
    });
  }

  incrementEmailVerificationAttempts(id: string) {
    return this.database.emailVerificationCode.update({
      where: { id },
      data: { attempts: { increment: 1 } },
    });
  }

  updatePassword(id: string, passwordHash: string): Promise<User> {
    return this.database.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: false },
    });
  }

  deletePasswordResetTokens(userId: string) {
    return this.database.passwordResetToken.deleteMany({ where: { userId } });
  }

  createPasswordResetToken(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return this.database.passwordResetToken.create({ data });
  }

  findPasswordResetToken(tokenHash: string) {
    return this.database.passwordResetToken.findUnique({ where: { tokenHash }, include: { user: true } });
  }

  markPasswordResetTokenUsed(id: string) {
    return this.database.passwordResetToken.update({ where: { id }, data: { usedAt: new Date() } });
  }
}
