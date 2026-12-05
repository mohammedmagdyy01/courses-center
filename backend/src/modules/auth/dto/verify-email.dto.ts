import { IsString, Matches } from "class-validator";
import { IsAuthEmail } from "./email-address.decorator.js";
import { TransformEmailAddress } from "../../../common/validation/email-address.decorator.js";

export class VerifyEmailDto {
  @IsAuthEmail()
  @TransformEmailAddress()
  email!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: "Verification code must be 6 digits" })
  code!: string;
}
