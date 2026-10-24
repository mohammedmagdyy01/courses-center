import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { acceptAdminInvitationSchema, createAdminInvitationSchema } from "./admin-invitations.schemas.js";
import { AdminInvitationsService } from "./admin-invitations.service.js";

export class AdminInvitationsController {
  constructor(private readonly service: AdminInvitationsService) {}

  invite = async (request: Request, response: Response) => {
    const actor = (request as AuthenticatedRequest).user;
    const input = createAdminInvitationSchema.parse(request.body);
    const invitation = await this.service.invite(input, actor.sub);
    response.status(201).json({ invitation });
  };

  accept = async (request: Request, response: Response) => {
    const input = acceptAdminInvitationSchema.parse(request.body);
    const user = await this.service.accept(input);
    response.json({ user });
  };
}