import { Transform } from "class-transformer";
import { IsString, MaxLength, MinLength, ValidateIf } from "class-validator";
import { RequireAtLeastOneProperty } from "../../../common/validation/validation.decorators.js";

@RequireAtLeastOneProperty()
export class UpdateCategoryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  name?: string;
}
