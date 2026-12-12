import { Transform, Type } from "class-transformer";
import { IsIn, IsInt, IsString, MaxLength, Min, ValidateBy, ValidateIf } from "class-validator";
import type { ValidationArguments } from "class-validator";

const invalidExplicitNull = Symbol("invalid-explicit-null");
const reviewStatuses = ["APPROVED", "REJECTED"] as const;

export class ReviewTrainerApplicationDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expectedRevision!: number;

  @IsIn(reviewStatuses)
  @ValidateBy({
    name: "requiresReviewNoteWhenRejected",
    validator: {
      validate(_value: unknown, arguments_?: ValidationArguments): boolean {
        if (!arguments_) return false;
        const input = arguments_.object as ReviewTrainerApplicationDto;
        return input.status !== "REJECTED" || Boolean(input.reviewNote);
      },
      defaultMessage: () => "A reason is required when rejecting an application",
    },
  })
  status!: (typeof reviewStatuses)[number];

  @ValidateIf((_object, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(1000)
  @Transform(({ value }) => {
    if (value === null) return invalidExplicitNull;
    if (typeof value !== "string") return value;
    return value.trim() || null;
  })
  reviewNote: string | null = null;
}
