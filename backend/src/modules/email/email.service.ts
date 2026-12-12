import type { EmailProvider } from "./email-provider.js";

export class EmailService {
  constructor(private readonly provider: EmailProvider) {}

  async sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
    await this.provider.send({
      to,
      subject: "Reset your Courses Center password",
      text: `Use this link to reset your password. It expires in 30 minutes:\n\n${resetUrl}`,
      type: "password_reset",
    });
  }

  async sendEmailVerificationCode(to: string, code: string): Promise<void> {
    await this.provider.send({
      to,
      subject: "Verify your Courses Center email",
      text: `Your Courses Center verification code is ${code}. It expires in 10 minutes.`,
      type: "email_verification",
    });
  }

  async sendAdminInvitationEmail(to: string, invitationUrl: string): Promise<"sent"> {
    await this.provider.send({
      to,
      subject: "Your Courses Center admin invitation",
      text: `You have been invited to become a Courses Center administrator. Accept the invitation and set your password within 24 hours:\n\n${invitationUrl}`,
      type: "admin_invitation",
    });
    return "sent";
  }
}
