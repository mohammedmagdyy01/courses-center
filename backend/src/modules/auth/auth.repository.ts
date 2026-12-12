import { Prisma, PrismaClient, User } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { retrySerializableTransaction } from "../../infrastructure/prisma/prisma-transaction-retry.js";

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

  replaceEmailVerificationCode(data: { userId: string; codeHash: string; expiresAt: Date }) {
    return this.database.$transaction(async (transaction) => {
      await transaction.emailVerificationCode.deleteMany({ where: { userId: data.userId } });
      return transaction.emailVerificationCode.create({
        data: {
          userId: data.userId,
          codeHash: data.codeHash,
          expiresAt: data.expiresAt,
        },
      });
    });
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
    return retrySerializableTransaction(() =>
      this.database.$transaction(async (transaction) => {
        const user = await transaction.user.update({
          where: { id },
          data: {
            passwordHash,
            mustChangePassword: false,
            accessTokenVersion: { increment: 1 },
          },
        });
        await transaction.passwordResetToken.deleteMany({ where: { userId: id } });
        return user;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
    );
  }

  incrementAccessTokenVersion(id: string) {
    return this.database.user.update({
      where: { id },
      data: { accessTokenVersion: { increment: 1 } },
    });
  }

  deletePasswordResetTokens(userId: string) {
    return this.database.passwordResetToken.deleteMany({ where: { userId } });
  }

  createPasswordResetToken(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return this.database.passwordResetToken.create({ data });
  }

  replacePasswordResetTokens(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return this.database.$transaction(async (transaction) => {
      await transaction.passwordResetToken.deleteMany({ where: { userId: data.userId } });
      return transaction.passwordResetToken.create({
        data: {
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
        },
      });
    });
  }

  findPasswordResetToken(tokenHash: string) {
    return this.database.passwordResetToken.findUnique({ where: { tokenHash }, include: { user: true } });
  }

  markPasswordResetTokenUsed(id: string) {
    return this.database.passwordResetToken.update({ where: { id }, data: { usedAt: new Date() } });
  }

  consumePasswordResetToken(tokenHash: string, passwordHash: string, now = new Date()) {
    return retrySerializableTransaction(() =>
      this.database.$transaction(async (transaction) => {
        const resetToken = await transaction.passwordResetToken.findUnique({
          where: { tokenHash },
          include: { user: true },
        });
        if (
          !resetToken ||
          resetToken.usedAt ||
          resetToken.expiresAt <= now ||
          !resetToken.user.isActive
        ) {
          throw new AppError(400, "This password reset link is invalid or expired");
        }

        const consumed = await transaction.passwordResetToken.updateMany({
          where: {
            id: resetToken.id,
            usedAt: null,
            expiresAt: { gt: now },
          },
          data: { usedAt: now },
        });
        if (consumed.count !== 1) {
          throw new AppError(400, "This password reset link is invalid or expired");
        }

        const user = await transaction.user.update({
          where: { id: resetToken.userId },
          data: {
            passwordHash,
            mustChangePassword: false,
            accessTokenVersion: { increment: 1 },
          },
        });
        await transaction.passwordResetToken.deleteMany({ where: { userId: resetToken.userId } });
        return user;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
    );
  }
}
