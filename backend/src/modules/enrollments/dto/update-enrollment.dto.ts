import { IsIn } from "class-validator";

const enrollmentStatuses = ["ACTIVE", "COMPLETED", "CANCELLED"] as const;

export class UpdateEnrollmentDto {
  @IsIn(enrollmentStatuses)
  status!: (typeof enrollmentStatuses)[number];
}
