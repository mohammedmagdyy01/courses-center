import { Request, Response } from "express";
import { CategoriesService } from "./categories.service.js";
import { createCategorySchema, updateCategorySchema } from "./categories.schemas.js";

export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  list = async (_request: Request, response: Response) => {
    const categories = await this.service.list();
    response.json({ categories });
  };

  getById = async (request: Request, response: Response) => {
    const category = await this.service.getById(String(request.params.id));
    response.json({ category });
  };

  create = async (request: Request, response: Response) => {
    const input = createCategorySchema.parse(request.body);
    const category = await this.service.create(input);
    response.status(201).json({ category });
  };

  update = async (request: Request, response: Response) => {
    const input = updateCategorySchema.parse(request.body);
    const category = await this.service.update(String(request.params.id), input);
    response.json({ category });
  };

  delete = async (request: Request, response: Response) => {
    await this.service.delete(String(request.params.id));
    response.sendStatus(204);
  };
}
