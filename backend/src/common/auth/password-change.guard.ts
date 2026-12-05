import { CanActivate, ExecutionContext, ForbiddenException, Injectable, InternalServerErrorException, UnauthorizedException } from "@nestjs/common";
import type { AuthenticatedRequest } from "./jwt-auth.guard.js";

@Injectable()
export class PasswordChangeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;

    if (!user) {
      throw new UnauthorizedException("Authentication is required");
    }

    if (typeof user.mustChangePassword !== "boolean") {
      throw new InternalServerErrorException("Password change status is unavailable");
    }

    if (user.mustChangePassword) {
      throw new ForbiddenException("You must change your password before continuing");
    }

    return true;
  }
}
