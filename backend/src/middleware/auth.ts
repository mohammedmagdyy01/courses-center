import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { AccessTokenPayload } from "../modules/auth/token.js";
import { prisma } from "../lib/prisma.js";

export type AuthenticatedRequest = Request & {
  user: AccessTokenPayload;
};

export async function authenticate(request: Request, _response: Response, next: NextFunction) {
  const authorization = request.header("authorization");
  const [scheme, bearerToken] = authorization?.split(" ") ?? [];
  const token = scheme === "Bearer" ? bearerToken : request.cookies?.accessToken;

  if (!token) {
    next(new AppError(401, "Authentication is required"));
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (!isAccessTokenPayload(payload)) {
      throw new Error("Invalid access token payload");
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { role: true, isActive: true },
    });

    if (!currentUser || !currentUser.isActive) {
      throw new AppError(401, "User account is not available");
    }

    (request as AuthenticatedRequest).user = { ...payload, role: currentUser.role };
    next();
  } catch {
    next(new AppError(401, "Invalid or expired access token"));
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const authenticatedRequest = request as Partial<AuthenticatedRequest>;

    if (!authenticatedRequest.user || !allowedRoles.includes(authenticatedRequest.user.role)) {
      next(new AppError(403, "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}

export async function requirePasswordChangeCleared(
  request: Request,
  _response: Response,
  next: NextFunction,
) {
  const authenticatedRequest = request as Partial<AuthenticatedRequest>;
  const userId = authenticatedRequest.user?.sub;

  if (!userId) {
    next(new AppError(401, "Authentication is required"));
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, isActive: true, mustChangePassword: true },
  });

  if (!user || !user.isActive) {
    next(new AppError(401, "User account is not available"));
    return;
  }

  if (user.mustChangePassword) {
    next(new AppError(403, "You must change your password before continuing"));
    return;
  }

  next();
}

function isAccessTokenPayload(payload: string | jwt.JwtPayload): payload is AccessTokenPayload {
  return (
    typeof payload !== "string" &&
    typeof payload.sub === "string" &&
    typeof payload.role === "string"
  );
}
