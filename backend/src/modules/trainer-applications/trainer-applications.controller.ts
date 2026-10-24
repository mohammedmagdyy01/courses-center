import { Request, Response } from "express";
import { TrainerApplicationStatus } from "@prisma/client";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { AppError } from "../../utils/app-error.js";
import {
  createTrainerApplicationSchema,
  reviewTrainerApplicationSchema,
} from "./trainer-applications.schemas.js";
import { TrainerApplicationsService } from "./trainer-applications.service.js";

export class TrainerApplicationsController {
  constructor(private readonly service: TrainerApplicationsService) {}

  getMine = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    response.json({ application: await this.service.getMine(actor.sub) });
  };

  submit = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = createTrainerApplicationSchema.parse(request.body);
    const application = await this.service.submit(actor.sub, input);
    response.status(201).json({ application });
  };

  list = async (request: Request, response: Response) => {
    const status = request.query.status;
    if (status !== undefined && status !== "PENDING" && status !== "APPROVED" && status !== "REJECTED") {
      throw new AppError(400, "Invalid application status");
    }
    response.json({ applications: await this.service.list(status as TrainerApplicationStatus | undefined) });
  };

  review = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = reviewTrainerApplicationSchema.parse(request.body);
    const application = await this.service.review(String(request.params.id), actor.sub, input);
    response.json({ application });
  };
}
