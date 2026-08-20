import { Request, Response } from "express";
import { AuthService } from "./auth.service.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";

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
}
