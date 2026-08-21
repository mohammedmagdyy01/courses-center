import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { PaymentsService } from "./payments.service.js";
import { createPaymentSchema, reviewPaymentSchema } from "./payments.schemas.js";

export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  list = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const payments = await this.service.list(actor);
    response.json({ payments });
  };

  getById = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const payment = await this.service.getById(String(request.params.id), actor);
    response.json({ payment });
  };

  create = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = createPaymentSchema.parse(request.body);
    const payment = await this.service.create(actor, input);
    response.status(201).json({ payment });
  };

  review = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = reviewPaymentSchema.parse(request.body);
    const payment = await this.service.review(String(request.params.id), actor, input);
    response.json({ payment });
  };
}
