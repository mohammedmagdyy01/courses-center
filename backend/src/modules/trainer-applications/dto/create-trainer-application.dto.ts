import { Transform } from "class-transformer";
import { IsString, MaxLength, MinLength, ValidateIf } from "class-validator";

const invalidExplicitNull = Symbol("invalid-explicit-null");

export class CreateTrainerApplicationDto {
  @IsString()
  @MinLength(30)
  @MaxLength(3000)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  motivation!: string;

  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(3000)
  @Transform(({ value }) => {
    if (value === null) return invalidExplicitNull;
    if (typeof value !== "string") return value;
    return value.trim() || null;
  })
  experience: string | null = null;
}
