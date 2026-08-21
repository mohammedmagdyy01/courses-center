import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { NotificationsService } from "./notifications.service.js";

export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  list = async (request: Request, response: Response) => {
    const userId = (request as AuthenticatedRequest).user.sub;
    const notifications = await this.service.list(userId);
    response.json({ notifications });
  };

  markRead = async (request: Request, response: Response) => {
    const userId = (request as AuthenticatedRequest).user.sub;
    await this.service.markRead(String(request.params.id), userId);
    response.sendStatus(204);
  };

  markAllRead = async (request: Request, response: Response) => {
    const userId = (request as AuthenticatedRequest).user.sub;
    await this.service.markAllRead(userId);
    response.sendStatus(204);
  };
}
