import { Transform } from "class-transformer";
import { IsString, Matches, MaxLength, MinLength } from "class-validator";
import { IsEmailAddress, TransformEmailAddress } from "../../../common/validation/email-address.decorator.js";
import { STRONG_PASSWORD_PATTERN } from "../../auth/password.js";

export class CreateTrainerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  name!: string;

  @IsEmailAddress()
  @TransformEmailAddress()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(STRONG_PASSWORD_PATTERN, {
    message: "Password must contain lowercase, uppercase, number, and special character",
  })
  temporaryPassword!: string;
}
