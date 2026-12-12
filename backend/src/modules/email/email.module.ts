import { Module } from "@nestjs/common";
import { EmailService } from "./email.service.js";
import { EMAIL_PROVIDER, type EmailProvider } from "./email-provider.js";
import { ResendProvider } from "./resend.provider.js";

@Module({
  providers: [
    ResendProvider,
    {
      provide: EMAIL_PROVIDER,
      useExisting: ResendProvider,
    },
    {
      provide: EmailService,
      useFactory: (provider: EmailProvider) => new EmailService(provider),
      inject: [EMAIL_PROVIDER],
    },
  ],
  exports: [EmailService],
})
export class EmailModule {}
