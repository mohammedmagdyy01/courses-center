import { IsBoolean, IsNumber, Min, ValidateIf } from "class-validator";

export class UpdateProgressDto {
  @IsBoolean()
  completed!: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  watchedSeconds?: number;
}
