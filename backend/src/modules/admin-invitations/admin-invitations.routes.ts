import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { passwordResetRateLimit } from "../../middleware/rate-limit.js";
import { AdminInvitationsController } from "./admin-invitations.controller.js";
import { AdminInvitationsRepository } from "./admin-invitations.repository.js";
import { AdminInvitationsService } from "./admin-invitations.service.js";

const repository = new AdminInvitationsRepository(prisma);
const service = new AdminInvitationsService(repository);
const controller = new AdminInvitationsController(service);

export const adminInvitationsRouter = Router();

adminInvitationsRouter.post("/", authenticate, requirePasswordChangeCleared, authorize(UserRole.ADMIN), controller.invite);
adminInvitationsRouter.post("/accept", passwordResetRateLimit, controller.accept);