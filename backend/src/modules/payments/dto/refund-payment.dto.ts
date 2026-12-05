import { Transform } from "class-transformer";
import { Equals, IsString, MaxLength, MinLength } from "class-validator";

export class RefundPaymentDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  refundReference!: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  reason!: string;

  @Equals(true)
  refundSent!: true;
}
