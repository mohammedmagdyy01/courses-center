import { IsInt, Min } from "class-validator";

export class SubmitTrainerApplicationDto {
  @IsInt()
  @Min(0)
  expectedRevision!: number;
}
