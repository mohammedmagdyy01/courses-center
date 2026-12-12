import { createHash, randomBytes } from "node:crypto";
import { UserRole } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { env } from "../../config/env.js";
import { hashPassword } from "../auth/password.js";
import { EmailService } from "../email/email.service.js";
import { toPublicUser } from "../users/user.mapper.js";
import type { AcceptAdminInvitationDto } from "./dto/accept-admin-invitation.dto.js";
import type { CreateAdminInvitationDto } from "./dto/create-admin-invitation.dto.js";
import { AdminInvitationsRepository } from "./admin-invitations.repository.js";

const invitationLifetimeMs = 24 * 60 * 60 * 1000;

export class AdminInvitationsService {
  constructor(
    private readonly repository: AdminInvitationsRepository,
    private readonly emailService: EmailService,
  ) {}

  async invite(input: CreateAdminInvitationDto, invitedById: string) {
    const existingUser = await this.repository.findUserByEmail(input.email);
    if (existingUser?.role === UserRole.ADMIN) {
      throw new AppError(409, "This email already belongs to an admin");
    }
    if (existingUser && (!existingUser.isActive || existingUser.role !== UserRole.USER)) {
      throw new AppError(409, "This email belongs to an account that cannot be invited as an admin");
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    const invitation = await this.repository.upsertInvitation({
      email: input.email,
      tokenHash,
      expiresAt: new Date(Date.now() + invitationLifetimeMs),
      invitedById,
    });
    const invitationUrl = `${env.FRONTEND_URL}/accept-admin-invite?token=${token}`;

    try {
      const delivery = await this.emailService.sendAdminInvitationEmail(input.email, invitationUrl);
      console.info(JSON.stringify({
        level: "info",
        event: "admin_invitation_sent",
        invitationId: invitation.id,
        invitedById,
        email: input.email,
        expiresAt: invitation.expiresAt.toISOString(),
        delivery,
      }));
      return { email: input.email, expiresAt: invitation.expiresAt, delivery };
    } catch (error) {
      await this.repository.revokeInvitation(tokenHash);
      console.error(JSON.stringify({
        level: "error",
        event: "admin_invitation_delivery_failed",
        invitationId: invitation.id,
        invitedById,
        providerError: error instanceof Error ? error.message : String(error),
      }));
      throw new AppError(502, "ADMIN_INVITATION_EMAIL_FAILED");
    }
  }

  async accept(input: AcceptAdminInvitationDto) {
    const user = await this.repository.acceptInvitation(
      hashToken(input.token),
      input.name,
      await hashPassword(input.password),
    );
    return toPublicUser(user);
  }
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}