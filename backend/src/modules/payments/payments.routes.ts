import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { PaymentsController } from "./payments.controller.js";
import { PaymentsRepository } from "./payments.repository.js";
import { PaymentsService } from "./payments.service.js";
import { notificationsService } from "../notifications/notifications.routes.js";

const paymentsRepository = new PaymentsRepository(prisma);
const paymentsService = new PaymentsService(paymentsRepository, notificationsService);
const paymentsController = new PaymentsController(paymentsService);

export const paymentsRouter = Router();

paymentsRouter.use(authenticate, requirePasswordChangeCleared);
paymentsRouter.get("/", paymentsController.list);
paymentsRouter.get("/:id", paymentsController.getById);
paymentsRouter.post("/", authorize(UserRole.USER), paymentsController.create);
paymentsRouter.patch(
  "/:id/review",
  authorize(UserRole.ADMIN),
  paymentsController.review,
);
