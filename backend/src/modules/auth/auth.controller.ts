import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { AuthService } from "./auth.service.js";
import { changePasswordSchema, loginSchema, registerSchema } from "./auth.schemas.js";

export class AuthController {
  constructor(private readonly service: AuthService) {}

  register = async (request: Request, response: Response) => {
    const input = registerSchema.parse(request.body);
    const result = await this.service.register(input);
    response.status(201).json(result);
  };

  login = async (request: Request, response: Response) => {
    const input = loginSchema.parse(request.body);
    const result = await this.service.login(input);
    response.json(result);
  };

  me = async (request: Request, response: Response) => {
    const authenticatedRequest = request as AuthenticatedRequest;
    const user = await this.service.getCurrentUser(authenticatedRequest.user.sub);
    response.json({ user });
  };

  changePassword = async (request: Request, response: Response) => {
    const authenticatedRequest = request as AuthenticatedRequest;
    const input = changePasswordSchema.parse(request.body);
    const user = await this.service.changePassword(authenticatedRequest.user.sub, input);
    response.json({ user });
  };

  logout = (_request: Request, response: Response) => {
    response.sendStatus(204);
  };
}
