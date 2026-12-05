import { Transform } from "class-transformer";
import { IsBoolean, IsString, MaxLength, MinLength, ValidateIf } from "class-validator";
import { RequireAtLeastOneProperty } from "../../../common/validation/validation.decorators.js";

@RequireAtLeastOneProperty()
export class UpdateUserDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
