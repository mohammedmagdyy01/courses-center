import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { env } from "../../../config/env.js";
import { ACCESS_TOKEN_COOKIE } from "../../../modules/auth/token.js";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from "../../../modules/auth/auth.schemas.js";
import { AuthService } from "../../../modules/auth/auth.service.js";
import { CurrentUser } from "../../common/auth/current-user.decorator.js";
import { JwtAuthGuard, type AuthenticatedUser } from "../../common/auth/jwt-auth.guard.js";
import { createAuthDtoValidationPipe } from "../../common/validation/validation.pipe.js";
import { ChangePasswordDto } from "./dto/change-password.dto.js";
import { ForgotPasswordDto } from "./dto/forgot-password.dto.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { VerifyEmailDto } from "./dto/verify-email.dto.js";

const accessTokenCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production",
  maxAge: 24 * 60 * 60 * 1000,
};

@Controller("api/auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  register(@Body(createAuthDtoValidationPipe(RegisterDto)) input: RegisterInput) {
    return this.authService.register(input);
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(createAuthDtoValidationPipe(LoginDto)) input: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(input);
    response.cookie(ACCESS_TOKEN_COOKIE, result.accessToken, accessTokenCookieOptions);
    return { user: result.user };
  }

  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body(createAuthDtoValidationPipe(VerifyEmailDto)) input: VerifyEmailInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyEmail(input);
    response.cookie(ACCESS_TOKEN_COOKIE, result.accessToken, accessTokenCookieOptions);
    return { user: result.user };
  }

  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body(createAuthDtoValidationPipe(ForgotPasswordDto)) input: ForgotPasswordInput) {
    await this.authService.requestPasswordReset(input);
    return { message: "If the email exists, a password reset link has been sent" };
  }

  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body(createAuthDtoValidationPipe(ResetPasswordDto)) input: ResetPasswordInput) {
    const user = await this.authService.resetPassword(input);
    return { user };
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() currentUser: AuthenticatedUser) {
    const user = await this.authService.getCurrentUser(currentUser.sub);
    return { user };
  }

  @Post("change-password")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body(createAuthDtoValidationPipe(ChangePasswordDto)) input: ChangePasswordInput,
  ) {
    const user = await this.authService.changePassword(currentUser.sub, input);
    return { user };
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(ACCESS_TOKEN_COOKIE, accessTokenCookieOptions);
  }
}
