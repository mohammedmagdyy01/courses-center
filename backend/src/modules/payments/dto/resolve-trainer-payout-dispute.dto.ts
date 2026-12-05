import { Transform } from "class-transformer";
import { IsIn, IsString, MaxLength, MinLength } from "class-validator";

export class ResolveTrainerPayoutDisputeDto {
  @IsIn(["CONFIRMED", "CANCELLED"])
  resolution!: "CONFIRMED" | "CANCELLED";

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  resolutionNote!: string;
}
