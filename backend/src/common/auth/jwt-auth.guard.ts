import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import type { Request } from "express";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import type { AccessTokenPayload } from "../../modules/auth/token.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";

export type AuthenticatedUser = {
  sub: string;
  role: UserRole;
  mustChangePassword: boolean;
};

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.header("authorization");
    const [scheme, bearerToken] = authorization?.split(" ") ?? [];
    const token = scheme === "Bearer" ? bearerToken : request.cookies?.accessToken;

    if (!token) {
      throw new UnauthorizedException("Authentication is required");
    }

    let payload: AccessTokenPayload;
    try {
      const verifiedPayload = jwt.verify(token, env.JWT_SECRET);
      if (!isAccessTokenPayload(verifiedPayload)) {
        throw new UnauthorizedException("Invalid or expired access token");
      }
      payload = verifiedPayload;
    } catch {
      throw new UnauthorizedException("Invalid or expired access token");
    }

    const currentUser = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { role: true, isActive: true, mustChangePassword: true, accessTokenVersion: true },
    });

    if (!currentUser || !currentUser.isActive) {
      throw new UnauthorizedException("Invalid or expired access token");
    }
    if ((payload.tokenVersion ?? 0) !== currentUser.accessTokenVersion) {
      throw new UnauthorizedException("Invalid or expired access token");
    }

    request.user = {
      sub: payload.sub,
      role: currentUser.role,
      mustChangePassword: currentUser.mustChangePassword,
    };
    return true;
  }
}

function isAccessTokenPayload(payload: string | jwt.JwtPayload): payload is AccessTokenPayload {
  return (
    typeof payload !== "string" &&
    typeof payload.sub === "string" &&
    typeof payload.role === "string"
  );
}
