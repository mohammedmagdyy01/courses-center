import { Transform } from "class-transformer";
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateIf } from "class-validator";
import { RequireAtLeastOneProperty } from "../../../common/validation/validation.decorators.js";

const paymentAccountMethods = ["BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH"] as const;

export class PlatformPaymentAccountDto {
  @IsIn(paymentAccountMethods)
  method!: (typeof paymentAccountMethods)[number];

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  label!: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  value!: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MaxLength(150)
  accountName?: string | null;

  @IsOptional()
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MaxLength(500)
  instructions?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

@RequireAtLeastOneProperty()
export class UpdatePlatformPaymentAccountDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(paymentAccountMethods)
  method?: (typeof paymentAccountMethods)[number];

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  label?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  value?: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MaxLength(150)
  accountName?: string | null;

  @IsOptional()
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MaxLength(500)
  instructions?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
