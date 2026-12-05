import { Allow } from "class-validator";

export class TrainerApplicationQueryDto {
  @Allow()
  status?: string;
}
