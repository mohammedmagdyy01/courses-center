import { Transform } from "class-transformer";
import { IsIn, IsString, MinLength, ValidateBy } from "class-validator";
import { PaymentMethod } from "@prisma/client";

const paymentMethods = ["BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH", "MANUAL_TRANSFER"] as const;

export class CreatePaymentDto {
  @IsString()
  @MinLength(1)
  enrollmentId!: string;

  @IsString()
  @MinLength(1)
  platformPaymentAccountId!: string;

  @IsIn(paymentMethods)
  method: PaymentMethod = PaymentMethod.MANUAL_TRANSFER;

  @IsString()
  @MinLength(1)
  @ValidateBy({
    name: "paymentProofRequired",
    validator: {
      validate(value: unknown): boolean {
        return typeof value === "string" && value.length > 0;
      },
      defaultMessage(): string {
        return "A payment proof uploaded through the platform is required";
      },
    },
  })
  proofToken!: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @ValidateBy({
    name: "maxLength",
    constraints: [100],
    validator: {
      validate(value: unknown): boolean {
        return typeof value === "string" && value.length <= 100;
      },
      defaultMessage(): string {
        return "String must contain at most 100 characters";
      },
    },
  })
  transactionRef!: string;

}
