import { Transform } from "class-transformer";
import { IsString, Matches } from "class-validator";
import { IsAuthEmail } from "./email-address.decorator.js";

export class VerifyEmailDto {
  @IsAuthEmail()
  @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() : value)
  email!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: "Verification code must be 6 digits" })
  code!: string;
}
