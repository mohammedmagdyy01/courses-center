import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { EnrollmentsController } from "./enrollments.controller.js";
import { EnrollmentsRepository } from "./enrollments.repository.js";
import { EnrollmentsService } from "./enrollments.service.js";
import { notificationsService } from "../notifications/notifications.routes.js";

const enrollmentsRepository = new EnrollmentsRepository(prisma);
const enrollmentsService = new EnrollmentsService(enrollmentsRepository, notificationsService);
const enrollmentsController = new EnrollmentsController(enrollmentsService);

export const enrollmentsRouter = Router();

enrollmentsRouter.use(authenticate, requirePasswordChangeCleared);
enrollmentsRouter.get("/", enrollmentsController.list);
enrollmentsRouter.get("/:id", enrollmentsController.getById);
enrollmentsRouter.post("/", authorize(UserRole.USER), enrollmentsController.create);
enrollmentsRouter.patch(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.TRAINER),
  enrollmentsController.update,
);
