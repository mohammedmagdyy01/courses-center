import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.js";
import { AuthService } from "./auth.service.js";
import { changePasswordSchema, forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, verifyEmailSchema } from "./auth.schemas.js";
import { ACCESS_TOKEN_COOKIE } from "./token.js";

const accessTokenCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 24 * 60 * 60 * 1000,
};

export class AuthController {
  constructor(private readonly service: AuthService) {}

  register = async (request: Request, response: Response) => {
    const input = registerSchema.parse(request.body);
    const result = await this.service.register(input);
    response.status(201).json(result);
  };

  verifyEmail = async (request: Request, response: Response) => {
    const input = verifyEmailSchema.parse(request.body);
    const result = await this.service.verifyEmail(input);
    response.cookie(ACCESS_TOKEN_COOKIE, result.accessToken, accessTokenCookieOptions);
    response.json({ user: result.user });
  };

  login = async (request: Request, response: Response) => {
    const input = loginSchema.parse(request.body);
    const result = await this.service.login(input);
    response.cookie(ACCESS_TOKEN_COOKIE, result.accessToken, accessTokenCookieOptions);
    response.json({ user: result.user });
  };

  forgotPassword = async (request: Request, response: Response) => {
    const input = forgotPasswordSchema.parse(request.body);
    await this.service.requestPasswordReset(input);
    response.json({ message: "If the email exists, a password reset link has been sent" });
  };

  resetPassword = async (request: Request, response: Response) => {
    const input = resetPasswordSchema.parse(request.body);
    const user = await this.service.resetPassword(input);
    response.json({ user });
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
    response.clearCookie(ACCESS_TOKEN_COOKIE, accessTokenCookieOptions);
    response.sendStatus(204);
  };
}
