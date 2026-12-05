import { IsOptional, IsString } from "class-validator";

export class PaymentMethodsQueryDto {
  @IsOptional()
  @IsString()
  enrollmentId?: string;
}

export class TrainerBalanceQueryDto {
  @IsOptional()
  @IsString()
  trainerId?: string;
}
