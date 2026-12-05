import { Transform } from "class-transformer";
import { Equals, IsString, MaxLength, ValidateIf } from "class-validator";

export class ConfirmTrainerPayoutDto {
  @Equals(true)
  confirmed!: true;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MaxLength(500)
  confirmationNote?: string;
}
