import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { EnrollmentsService } from "./enrollments.service.js";
import { createEnrollmentSchema, updateEnrollmentSchema } from "./enrollments.schemas.js";

export class EnrollmentsController {
  constructor(private readonly service: EnrollmentsService) {}

  list = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const enrollments = await this.service.list(actor);
    response.json({ enrollments });
  };

  getById = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const enrollment = await this.service.getById(String(request.params.id), actor);
    response.json({ enrollment });
  };

  create = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = createEnrollmentSchema.parse(request.body);
    const enrollment = await this.service.create(actor, input);
    response.status(201).json({ enrollment });
  };

  update = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = updateEnrollmentSchema.parse(request.body);
    const enrollment = await this.service.update(String(request.params.id), actor, input);
    response.json({ enrollment });
  };
}
