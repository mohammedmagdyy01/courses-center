import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { PaymentsController } from "./payments.controller.js";
import { PaymentsRepository } from "./payments.repository.js";
import { PaymentsService } from "./payments.service.js";
import { notificationsService } from "../notifications/notifications.routes.js";
import { VideoStorageService } from "../progress/video-storage.service.js";
import multer from "multer";

const paymentsRepository = new PaymentsRepository(prisma);
const paymentsService = new PaymentsService(paymentsRepository, notificationsService, new VideoStorageService());
const paymentsController = new PaymentsController(paymentsService);
const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => callback(null, file.mimetype.startsWith("image/")),
});

export const paymentsRouter = Router();

paymentsRouter.use(authenticate, requirePasswordChangeCleared);
paymentsRouter.get("/", paymentsController.list);
paymentsRouter.get("/methods", paymentsController.methods);
paymentsRouter.get("/platform/accounts", authorize(UserRole.ADMIN), paymentsController.platformAccounts);
paymentsRouter.post("/platform/accounts", authorize(UserRole.ADMIN), paymentsController.createPlatformAccount);
paymentsRouter.patch("/platform/accounts/:id", authorize(UserRole.ADMIN), paymentsController.updatePlatformAccount);
paymentsRouter.delete("/platform/accounts/:id", authorize(UserRole.ADMIN), paymentsController.deletePlatformAccount);
paymentsRouter.get("/platform/commission", authorize(UserRole.ADMIN), paymentsController.getCommission);
paymentsRouter.put("/platform/commission", authorize(UserRole.ADMIN), paymentsController.setCommission);
paymentsRouter.get("/trainer/balance", authorize(UserRole.ADMIN, UserRole.TRAINER), paymentsController.trainerBalance);
paymentsRouter.get("/trainer/payouts", authorize(UserRole.ADMIN, UserRole.TRAINER), paymentsController.payouts);
paymentsRouter.post("/trainer/payouts", authorize(UserRole.ADMIN), paymentsController.createPayout);
paymentsRouter.patch("/trainer/payouts/:id/confirm", authorize(UserRole.TRAINER), paymentsController.confirmPayout);
paymentsRouter.patch("/trainer/payouts/:id/dispute", authorize(UserRole.TRAINER), paymentsController.disputePayout);
paymentsRouter.patch("/trainer/payouts/:id/resolve", authorize(UserRole.ADMIN), paymentsController.resolvePayoutDispute);
paymentsRouter.get("/trainer/:trainerId/accounts", authorize(UserRole.ADMIN), paymentsController.trainerAccountsForAdmin);
paymentsRouter.get("/trainer/accounts", authorize(UserRole.TRAINER), paymentsController.trainerAccounts);
paymentsRouter.post("/trainer/accounts", authorize(UserRole.TRAINER), paymentsController.saveTrainerAccount);
paymentsRouter.delete("/trainer/accounts/:id", authorize(UserRole.TRAINER), paymentsController.deleteTrainerAccount);
paymentsRouter.post("/proof", authorize(UserRole.USER), proofUpload.single("proof"), paymentsController.uploadProof);
paymentsRouter.get("/:id", paymentsController.getById);
paymentsRouter.post("/", authorize(UserRole.USER), paymentsController.create);
paymentsRouter.post("/:id/refund", authorize(UserRole.ADMIN), paymentsController.refund);
paymentsRouter.patch(
  "/:id/review",
  authorize(UserRole.ADMIN, UserRole.TRAINER),
  paymentsController.review,
);
