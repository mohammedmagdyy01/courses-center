import { PrismaClient, User, UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";

export class AdminInvitationsRepository {
  constructor(private readonly database: PrismaClient) {}

  findUserByEmail(email: string) {
    return this.database.user.findUnique({
      where: { email },
      select: { id: true, role: true, isActive: true },
    });
  }

  upsertInvitation(data: { email: string; tokenHash: string; expiresAt: Date; invitedById: string }) {
    return this.database.adminInvitation.upsert({
      where: { email: data.email },
      create: data,
      update: {
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        invitedById: data.invitedById,
        acceptedAt: null,
        revokedAt: null,
        createdAt: new Date(),
      },
    });
  }

  revokeInvitation(tokenHash: string) {
    return this.database.adminInvitation.updateMany({
      where: { tokenHash, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  acceptInvitation(tokenHash: string, name: string, passwordHash: string): Promise<User> {
    return this.database.$transaction(async (transaction) => {
      const invitation = await transaction.adminInvitation.findUnique({ where: { tokenHash } });
      if (!invitation || invitation.acceptedAt || invitation.revokedAt || invitation.expiresAt <= new Date()) {
        throw new AppError(400, "This admin invitation is invalid or expired");
      }

      const existingUser = await transaction.user.findUnique({ where: { email: invitation.email } });
      if (existingUser && (!existingUser.isActive || existingUser.role !== UserRole.USER)) {
        throw new AppError(409, "This account cannot accept an admin invitation");
      }

      let user: User;
      if (existingUser) {
        user = await transaction.user.update({
          where: { id: existingUser.id },
          data: {
            name,
            passwordHash,
            role: UserRole.ADMIN,
            isActive: true,
            emailVerified: true,
            mustChangePassword: false,
            accessTokenVersion: { increment: 1 },
          },
        });
      } else {
        user = await transaction.user.create({
          data: {
            name,
            email: invitation.email,
            passwordHash,
            role: UserRole.ADMIN,
            isActive: true,
            emailVerified: true,
            mustChangePassword: false,
          },
        });
      }

      const markedAccepted = await transaction.adminInvitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });
      if (markedAccepted.count !== 1) {
        throw new AppError(409, "This admin invitation has already been used");
      }

      return user;
    });
  }
}