import { env } from "../../config/env.js";

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  if (!env.RESEND_API_KEY) {
    console.info(`[password-reset] ${to}: ${resetUrl}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject: "Reset your Courses Center password",
      text: `Use this link to reset your password. It expires in 30 minutes:\n\n${resetUrl}`,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("Password reset email was rejected by Resend", response.status, details);
    console.info(`[password-reset-fallback] ${to}: ${resetUrl}`);
    throw new Error(`Email provider rejected the message (${response.status})`);
  }
}

export async function sendEmailVerificationCode(to: string, code: string) {
  const text = `Your Courses Center verification code is ${code}. It expires in 10 minutes.`;

  if (!env.RESEND_API_KEY) {
    console.info(`[email-verification] ${to}: ${code}`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: "Verify your Courses Center email", text }),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("Email verification was rejected by Resend", response.status, details);
    console.info(`[email-verification-fallback] ${to}: ${code}`);
    if (process.env.NODE_ENV === "production") {
      throw new Error(`Email provider rejected the message (${response.status})`);
    }
  }
}

export async function sendAdminInvitationEmail(to: string, invitationUrl: string) {
  const text = `You have been invited to become a Courses Center administrator. Accept the invitation and set your password within 24 hours:\n\n${invitationUrl}`;

  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") {
      throw new Error("Admin invitation email is not configured");
    }
    console.info(`[admin-invitation] ${to}: ${invitationUrl}`);
    return "logged" as const;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject: "Your Courses Center admin invitation",
      text,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("Admin invitation email was rejected by Resend", response.status, details);
    throw new Error(`Email provider rejected the invitation (${response.status})`);
  }

  return "sent" as const;
}