import { env } from "../../config/env.js";
import type { EmailMessage, EmailProvider } from "./email-provider.js";

export class ResendProvider implements EmailProvider {
  async send(message: EmailMessage): Promise<void> {
    if (!env.RESEND_API_KEY) {
      console.error(JSON.stringify({
        level: "error",
        event: "email_delivery_not_configured",
        emailType: message.type,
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
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });

    if (!response.ok) {
      console.error(JSON.stringify({
        level: "error",
        event: "email_delivery_rejected",
        emailType: message.type,
        status: response.status,
      }));
      throw new Error(`Email provider rejected ${message.type} email (${response.status})`);
    }
  }
}
