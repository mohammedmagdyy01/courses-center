import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateBy,
  ValidateNested,
} from "class-validator";
import type { ValidationArguments } from "class-validator";

function trimOptionalText({ value }: { value: unknown }) {
  return typeof value === "string" ? value.trim() || null : value;
}

function isSafeHttpsUrl(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname.length > 0 &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

export function IsSafeHttpsUrl(): PropertyDecorator {
  return (target, propertyName) => {
    ValidateBy({
      name: "isSafeHttpsUrl",
      validator: {
        validate: isSafeHttpsUrl,
        defaultMessage: () => "Must be a valid HTTPS URL without embedded credentials",
      },
    })(target, propertyName);
  };
}

export class TrainerApplicationEducationDto {
  @Transform(trimOptionalText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  institution!: string;

  @Transform(trimOptionalText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  degree!: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(200)
  fieldOfStudy?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(new Date().getFullYear() + 1)
  graduationYear?: number | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}

export class WorkExperienceDto {
  @Transform(trimOptionalText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  company!: string;

  @Transform(trimOptionalText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  position!: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(3000)
  description?: string | null;

  @IsDateString({ strict: true })
  startDate!: string;

  @IsOptional()
  @Transform(({ value }) => value === "" ? null : value)
  @IsDateString({ strict: true })
  endDate?: string | null;

  @IsBoolean()
  @ValidateBy({
    name: "employmentDatesConsistent",
    validator: {
      validate(value: unknown, arguments_?: ValidationArguments): boolean {
        if (!arguments_) return false;
        const entry = arguments_.object as WorkExperienceDto;
        if (typeof value !== "boolean" || typeof entry.startDate !== "string") return true;
        if (value) return entry.endDate === undefined || entry.endDate === null;
        if (typeof entry.endDate !== "string") return false;
        return entry.startDate <= entry.endDate;
      },
      defaultMessage: () =>
        "Current roles must not have an end date; other roles require an end date on or after the start date",
    },
  })
  isCurrent!: boolean;
}

export class TrainerApplicationPortfolioDto {
  @Transform(trimOptionalText)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(3000)
  description?: string | null;

  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(2048)
  @IsSafeHttpsUrl()
  projectUrl!: string;
}

export class TrainerApplicationProfileDto {
  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(3000)
  motivation?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(3000)
  experience?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(5000)
  professionalBio?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(100)
  teachingExperienceDuration?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(5000)
  teachingExperienceDescription?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsSafeHttpsUrl()
  @MaxLength(2048)
  linkedinUrl?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsSafeHttpsUrl()
  @MaxLength(2048)
  githubUrl?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsSafeHttpsUrl()
  @MaxLength(2048)
  websiteUrl?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => Array.isArray(value)
    ? value.map((item) => typeof item === "string" ? item.trim() : item)
    : value)
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(100, { each: true })
  expertise?: string[];

  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => TrainerApplicationEducationDto)
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  education?: TrainerApplicationEducationDto[];

  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => WorkExperienceDto)
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  workExperience?: WorkExperienceDto[];

  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => TrainerApplicationPortfolioDto)
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  portfolio?: TrainerApplicationPortfolioDto[];
}
