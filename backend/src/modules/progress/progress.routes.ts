import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { ProgressController } from "./progress.controller.js";
import { ProgressRepository } from "./progress.repository.js";
import { ProgressService } from "./progress.service.js";
import { VideoStorageService } from "./video-storage.service.js";
import multer from "multer";
import { notificationsService } from "../notifications/notifications.routes.js";

const progressRepository = new ProgressRepository(prisma);
const videoStorageService = new VideoStorageService();
const progressService = new ProgressService(progressRepository, notificationsService, videoStorageService);
const progressController = new ProgressController(progressService);
const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => callback(null, file.mimetype.startsWith("video/")),
});

export const progressRouter = Router();

progressRouter.use(authenticate, requirePasswordChangeCleared);
progressRouter.get("/lessons/course/:courseId", progressController.listLessons);
progressRouter.post("/lessons", authorize(UserRole.ADMIN, UserRole.TRAINER), progressController.createLesson);
progressRouter.patch("/lessons/:id", authorize(UserRole.ADMIN, UserRole.TRAINER), progressController.updateLesson);
progressRouter.delete("/lessons/:id", authorize(UserRole.ADMIN, UserRole.TRAINER), progressController.deleteLesson);
progressRouter.post(
  "/lessons/:id/video",
  authorize(UserRole.ADMIN, UserRole.TRAINER),
  videoUpload.single("video"),
  progressController.uploadLessonVideo,
);
progressRouter.get("/me", authorize(UserRole.USER), progressController.listMyProgress);
progressRouter.patch(
  "/lessons/:lessonId/complete",
  authorize(UserRole.USER),
  progressController.updateLessonProgress,
);
