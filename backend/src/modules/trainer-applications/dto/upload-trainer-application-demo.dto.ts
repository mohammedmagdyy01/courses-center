import { Type } from "class-transformer";
import { IsInt, Min } from "class-validator";

export class UploadTrainerApplicationDemoDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expectedRevision!: number;
}
