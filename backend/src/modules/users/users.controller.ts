import { Request, Response } from "express";
import { createTrainerSchema, updateTrainerSchema } from "./users.schemas.js";
import { UsersService } from "./users.service.js";
import { getPagination, paginationQuerySchema } from "../../utils/pagination.js";

export class UsersController {
  constructor(private readonly service: UsersService) {}

  listUsers = async (request: Request, response: Response) => {
    const query = paginationQuerySchema.parse(request.query);
    const result = await this.service.listUsers(query.page, query.pageSize, query.search);
    response.json({ users: result.users, pagination: getPagination(query.page, query.pageSize, result.total) });
  };

  getUserById = async (request: Request, response: Response) => {
    const user = await this.service.getUserById(String(request.params.id));
    response.json({ user });
  };

  listTrainers = async (_request: Request, response: Response) => {
    const trainers = await this.service.listTrainers();
    response.json({ trainers });
  };

  createTrainer = async (request: Request, response: Response) => {
    const input = createTrainerSchema.parse(request.body);
    const trainer = await this.service.createTrainer(input);
    response.status(201).json({ trainer });
  };

  updateUser = async (request: Request, response: Response) => {
    const input = updateTrainerSchema.parse(request.body);
    const user = await this.service.updateUser(String(request.params.id), input);
    response.json({ user });
  };

  updateTrainer = async (request: Request, response: Response) => {
    const input = updateTrainerSchema.parse(request.body);
    const trainer = await this.service.updateTrainer(String(request.params.id), input);
    response.json({ trainer });
  };

  deleteUser = async (request: Request, response: Response) => {
    await this.service.deleteUser(String(request.params.id));
    response.sendStatus(204);
  };
}
