import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { ProgressController } from "./progress.controller.js";
import { ProgressRepository } from "./progress.repository.js";
import { ProgressService } from "./progress.service.js";
import { notificationsService } from "../notifications/notifications.routes.js";

const progressRepository = new ProgressRepository(prisma);
const progressService = new ProgressService(progressRepository, notificationsService);
const progressController = new ProgressController(progressService);

export const progressRouter = Router();

progressRouter.use(authenticate, requirePasswordChangeCleared);
progressRouter.get("/lessons/course/:courseId", progressController.listLessons);
progressRouter.post("/lessons", authorize(UserRole.ADMIN, UserRole.TRAINER), progressController.createLesson);
progressRouter.patch("/lessons/:id", authorize(UserRole.ADMIN, UserRole.TRAINER), progressController.updateLesson);
progressRouter.delete("/lessons/:id", authorize(UserRole.ADMIN, UserRole.TRAINER), progressController.deleteLesson);
progressRouter.get("/me", authorize(UserRole.USER), progressController.listMyProgress);
progressRouter.patch(
  "/lessons/:lessonId/complete",
  authorize(UserRole.USER),
  progressController.updateLessonProgress,
);
