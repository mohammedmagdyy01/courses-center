import { User } from "@prisma/client";
import { AppError } from "../../utils/app-error.js";
import { AuthRepository } from "./auth.repository.js";
import type { ChangePasswordDto } from "./dto/change-password.dto.js";
import type { ForgotPasswordDto } from "./dto/forgot-password.dto.js";
import type { LoginDto } from "./dto/login.dto.js";
import type { RegisterDto } from "./dto/register.dto.js";
import type { ResetPasswordDto } from "./dto/reset-password.dto.js";
import type { VerifyEmailDto } from "./dto/verify-email.dto.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createAccessToken } from "./token.js";
import { PublicUser, toPublicUser } from "../users/user.mapper.js";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { env } from "../../config/env.js";
import { EmailService } from "../email/email.service.js";

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly emailService: EmailService,
    private readonly requireEmailVerification: boolean = env.REQUIRE_EMAIL_VERIFICATION,
  ) {}

  async register(input: RegisterDto) {
    const existingUser = await this.repository.findByEmail(input.email);
    if (existingUser) {
      throw new AppError(409, "Email is already registered");
    }

    const user = await this.repository.createUser({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      mustChangePassword: false,
      emailVerified: false,
    });

    if (this.requireEmailVerification) {
      const code = String(randomInt(100000, 1000000));
      await this.repository.createEmailVerificationCode({
        userId: user.id,
        codeHash: hashResetToken(code),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      });
      try {
        await this.emailService.sendEmailVerificationCode(user.email, code);
      } catch {
        console.error(JSON.stringify({
          level: "error",
          event: "verification_email_delivery_failed",
          emailType: "email_verification",
        }));
        throw new AppError(502, "Account was created, but the verification email could not be sent. Request a new code.");
      }
    }
    return {
      email: user.email,
      emailVerificationRequired: this.requireEmailVerification,
    };
  }

  async login(input: LoginDto) {
    const user = await this.repository.findByEmail(input.email);
    const passwordIsValid = user ? await verifyPassword(input.password, user.passwordHash) : false;

    if (!user || !passwordIsValid || !user.isActive) {
      throw new AppError(401, "Invalid email or password");
    }
    if (this.requireEmailVerification && !user.emailVerified) {
      throw new AppError(403, "Please verify your email before signing in");
    }

    return this.buildAuthResponse(user);
  }

  async verifyEmail(input: VerifyEmailDto) {
    const user = await this.repository.findByEmail(input.email);
    const verification = user ? await this.repository.findEmailVerificationCode(user.id) : null;
    if (!user || user.emailVerified || !verification || verification.expiresAt <= new Date() || verification.attempts >= 5) {
      throw new AppError(400, "This verification code is invalid or expired");
    }

    if (hashResetToken(input.code) !== verification.codeHash) {
      await this.repository.incrementEmailVerificationAttempts(verification.id);
      throw new AppError(400, "This verification code is invalid or expired");
    }

    const verifiedUser = await this.repository.markEmailVerified(user.id);
    await this.repository.deleteEmailVerificationCodes(user.id);
    return this.buildAuthResponse(verifiedUser);
  }

  async resendEmailVerification(input: ForgotPasswordDto): Promise<void> {
    const user = await this.repository.findByEmail(input.email);
    if (!user?.isActive || user.emailVerified) {
      return;
    }

    const code = String(randomInt(100000, 1000000));
    await this.repository.replaceEmailVerificationCode({
      userId: user.id,
      codeHash: hashResetToken(code),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });
    try {
      await this.emailService.sendEmailVerificationCode(user.email, code);
    } catch {
      console.error(JSON.stringify({
        level: "error",
        event: "verification_email_resend_failed",
        emailType: "email_verification",
      }));
      throw new AppError(502, "Verification email could not be sent. Please try again.");
    }
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.repository.findById(userId);

    if (!user || !user.isActive) {
      throw new AppError(401, "User account is not available");
    }

    return toPublicUser(user);
  }

  async changePassword(userId: string, input: ChangePasswordDto): Promise<PublicUser> {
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

  async logout(userId: string): Promise<void> {
    await this.repository.incrementAccessTokenVersion(userId);
  }

  async requestPasswordReset(input: ForgotPasswordDto) {
    const user = await this.repository.findByEmail(input.email);
    if (user?.isActive) {
      const token = randomBytes(32).toString("hex");
      await this.repository.replacePasswordResetTokens({
        userId: user.id,
        tokenHash: hashResetToken(token),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });
      const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${token}`;
      try {
        await this.emailService.sendPasswordResetEmail(user.email, resetUrl);
      } catch {
        await this.repository.deletePasswordResetTokens(user.id);
        console.error(JSON.stringify({
          level: "error",
          event: "password_reset_email_delivery_failed",
          emailType: "password_reset",
        }));
        throw new AppError(502, "Password reset email could not be sent");
      }
    }
  }

  async resetPassword(input: ResetPasswordDto): Promise<PublicUser> {
    const user = await this.repository.consumePasswordResetToken(
      hashResetToken(input.token),
      await hashPassword(input.newPassword),
    );
    return toPublicUser(user);
  }

  private buildAuthResponse(user: User) {
    return {
      user: toPublicUser(user),
      accessToken: createAccessToken({
        sub: user.id,
        role: user.role,
        tokenVersion: user.accessTokenVersion,
      }),
    };
  }
}

function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
