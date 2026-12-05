import { IsString, Matches, MaxLength, MinLength } from "class-validator";
import { STRONG_PASSWORD_PATTERN } from "../password.js";

export class ResetPasswordDto {
  @IsString()
  @MinLength(32, { message: "Too small: expected string to have >=32 characters" })
  token!: string;

  @IsString()
  @MinLength(8, { message: "Too small: expected string to have >=8 characters" })
  @MaxLength(72, { message: "Too big: expected string to have <=72 characters" })
  @Matches(STRONG_PASSWORD_PATTERN, {
    message: "Password must contain lowercase, uppercase, number, and special character",
  })
  newPassword!: string;
}
