import { Transform } from "class-transformer";
import { IsString, Matches, MaxLength, MinLength } from "class-validator";
import { STRONG_PASSWORD_PATTERN } from "../../auth/password.js";

export class AcceptAdminInvitationDto {
  @IsString()
  @MinLength(64)
  @MaxLength(128)
  token!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  name!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(STRONG_PASSWORD_PATTERN, {
    message: "Password must contain lowercase, uppercase, number, and special character",
  })
  password!: string;
}
