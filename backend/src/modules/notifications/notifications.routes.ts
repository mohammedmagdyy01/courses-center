import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { authenticate, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { NotificationsController } from "./notifications.controller.js";
import { NotificationsRepository } from "./notifications.repository.js";
import { NotificationsService } from "./notifications.service.js";

const notificationsRepository = new NotificationsRepository(prisma);
const notificationsService = new NotificationsService(notificationsRepository);
const notificationsController = new NotificationsController(notificationsService);

export const notificationsRouter = Router();

notificationsRouter.use(authenticate, requirePasswordChangeCleared);
notificationsRouter.get("/", notificationsController.list);
notificationsRouter.patch("/:id/read", notificationsController.markRead);
notificationsRouter.patch("/read-all", notificationsController.markAllRead);

export { notificationsService };
