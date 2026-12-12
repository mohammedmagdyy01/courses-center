export type EmailType = "password_reset" | "email_verification" | "admin_invitation";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  type: EmailType;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}

export const EMAIL_PROVIDER = Symbol("EMAIL_PROVIDER");
