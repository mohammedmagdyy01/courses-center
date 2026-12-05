import { Transform } from "class-transformer";
import { IsNumber, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from "class-validator";
import { IsMultipleOfCent } from "../../../common/validation/validation.decorators.js";

export class TrainerPayoutDto {
  @IsString()
  @MinLength(1)
  trainerId!: string;

  @IsString()
  @MinLength(1)
  payoutAccountId!: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(Number.MIN_VALUE)
  @Max(1_000_000_000)
  @IsMultipleOfCent()
  amount!: number;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  transferReference!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MaxLength(500)
  note?: string;
}
