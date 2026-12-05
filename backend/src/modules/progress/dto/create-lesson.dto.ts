import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from "class-validator";
import { IsOptionalNullableUrl } from "../../../common/validation/validation.decorators.js";

export class CreateLessonDto {
  @IsString()
  @MinLength(1)
  courseId!: string;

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

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsOptionalNullableUrl()
  @MaxLength(500)
  contentUrl?: string | null;

  @IsInt()
  @Min(1)
  position!: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isPublished?: boolean;
}
