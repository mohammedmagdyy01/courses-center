import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedRequest } from "./jwt-auth.guard.js";
import { ROLES_METADATA_KEY } from "./roles.decorator.js";

const userRoles = new Set<string>(Object.values(UserRole));

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<unknown>(ROLES_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredRoles === undefined) {
      return true;
    }

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!isRoleList(requiredRoles) || !user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException("You do not have permission to perform this action");
    }

    return true;
  }
}

function isRoleList(value: unknown): value is UserRole[] {
  return Array.isArray(value) && value.every(isUserRole);
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && userRoles.has(value);
}
