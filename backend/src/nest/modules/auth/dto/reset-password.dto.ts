import { IsString, Matches, MaxLength, MinLength } from "class-validator";

export class ResetPasswordDto {
  @IsString()
  @MinLength(32, { message: "Too small: expected string to have >=32 characters" })
  token!: string;

  @IsString()
  @MinLength(8, { message: "Too small: expected string to have >=8 characters" })
  @MaxLength(72, { message: "Too big: expected string to have <=72 characters" })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s]).+$/, {
    message: "Password must contain lowercase, uppercase, number, and special character",
  })
  newPassword!: string;
}
