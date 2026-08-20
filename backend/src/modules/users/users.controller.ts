import { Request, Response } from "express";
import { createTrainerSchema, updateTrainerSchema } from "./users.schemas.js";
import { UsersService } from "./users.service.js";

export class UsersController {
  constructor(private readonly service: UsersService) {}

  listTrainers = async (_request: Request, response: Response) => {
    const trainers = await this.service.listTrainers();
    response.json({ trainers });
  };

  createTrainer = async (request: Request, response: Response) => {
    const input = createTrainerSchema.parse(request.body);
    const trainer = await this.service.createTrainer(input);
    response.status(201).json({ trainer });
  };

  updateTrainer = async (request: Request, response: Response) => {
    const input = updateTrainerSchema.parse(request.body);
    const trainer = await this.service.updateTrainer(String(request.params.id), input);
    response.json({ trainer });
  };
}
