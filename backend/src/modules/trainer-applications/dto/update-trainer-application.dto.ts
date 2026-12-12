import { IsInt, Min } from "class-validator";
import { TrainerApplicationProfileDto } from "./trainer-application-profile.dto.js";

export class UpdateTrainerApplicationDto extends TrainerApplicationProfileDto {
  @IsInt()
  @Min(0)
  expectedRevision!: number;
}
