import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from "class-validator";
import { HasAtMostTwoDecimalPlaces } from "../../../common/validation/validation.decorators.js";

export class CreateCourseDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  description?: string | null;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @HasAtMostTwoDecimalPlaces({ message: "Price must have at most two decimal places" })
  price!: number;

  @IsInt()
  @Min(0)
  @Max(50)
  discountPercent = 0;

  @IsString()
  @MinLength(1)
  categoryId!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  trainerId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isPublished?: boolean;
}
