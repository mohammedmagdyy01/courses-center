import { env } from "../../config/env.js";

async function sendEmail(to: string, subject: string, text: string, emailType: string) {
  if (!env.RESEND_API_KEY) {
    console.error(JSON.stringify({
      level: "error",
      event: "email_delivery_not_configured",
      emailType,
    }));
    throw new Error("Email delivery is not configured");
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
      subject,
      text,
    }),
  });

  if (!response.ok) {
    console.error(JSON.stringify({
      level: "error",
      event: "email_delivery_rejected",
      emailType,
      status: response.status,
    }));
    throw new Error(`Email provider rejected ${emailType} email (${response.status})`);
  }
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  await sendEmail(
    to,
    "Reset your Courses Center password",
    `Use this link to reset your password. It expires in 30 minutes:\n\n${resetUrl}`,
    "password_reset",
  );
}

export async function sendEmailVerificationCode(to: string, code: string) {
  const text = `Your Courses Center verification code is ${code}. It expires in 10 minutes.`;
  await sendEmail(to, "Verify your Courses Center email", text, "email_verification");
}

export async function sendAdminInvitationEmail(to: string, invitationUrl: string) {
  const text = `You have been invited to become a Courses Center administrator. Accept the invitation and set your password within 24 hours:\n\n${invitationUrl}`;
  await sendEmail(to, "Your Courses Center admin invitation", text, "admin_invitation");
  return "sent" as const;
}
