import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { CoursesService } from "./courses.service.js";
import { createCourseSchema, updateCourseSchema } from "./courses.schemas.js";
import { getPagination, paginationQuerySchema } from "../../utils/pagination.js";

export class CoursesController {
  constructor(private readonly service: CoursesService) {}

  list = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const query = paginationQuerySchema.parse(request.query);
    const result = await this.service.list(actor, query.page, query.pageSize, query.search);
    response.json({ courses: result.courses, pagination: getPagination(query.page, query.pageSize, result.total) });
  };

  getById = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const course = await this.service.getById(String(request.params.id), actor);
    response.json({ course });
  };

  create = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = createCourseSchema.parse(request.body);
    const course = await this.service.create(actor, input);
    response.status(201).json({ course });
  };

  update = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = updateCourseSchema.parse(request.body);
    const course = await this.service.update(String(request.params.id), actor, input);
    response.json({ course });
  };

  delete = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    await this.service.delete(String(request.params.id), actor);
    response.sendStatus(204);
  };
}
