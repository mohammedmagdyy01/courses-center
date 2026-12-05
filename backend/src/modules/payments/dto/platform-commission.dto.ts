import { IsNumber, Max, Min } from "class-validator";
import { IsMultipleOfCent } from "../../../common/validation/validation.decorators.js";

export class PlatformCommissionDto {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(100)
  @IsMultipleOfCent()
  commissionPercent!: number;
}
