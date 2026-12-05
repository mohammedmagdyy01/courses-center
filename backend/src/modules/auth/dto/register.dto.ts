import { Transform } from "class-transformer";
import { IsString, Matches, MaxLength, MinLength } from "class-validator";
import { IsAuthEmail } from "./email-address.decorator.js";
import { TransformEmailAddress } from "../../../common/validation/email-address.decorator.js";
import { STRONG_PASSWORD_PATTERN } from "../password.js";

export class RegisterDto {
  @IsString()
  @MinLength(2, { message: "Too small: expected string to have >=2 characters" })
  @MaxLength(100, { message: "Too big: expected string to have <=100 characters" })
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  name!: string;

  @IsAuthEmail()
  @TransformEmailAddress()
  email!: string;

  @IsString()
  @MinLength(8, { message: "Too small: expected string to have >=8 characters" })
  @MaxLength(72, { message: "Too big: expected string to have <=72 characters" })
  @Matches(STRONG_PASSWORD_PATTERN, {
    message: "Password must contain lowercase, uppercase, number, and special character",
  })
  password!: string;
}
