import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { TrainerApplicationsController } from "./trainer-applications.controller.js";
import { TrainerApplicationsRepository } from "./trainer-applications.repository.js";
import { TrainerApplicationsService } from "./trainer-applications.service.js";

const repository = new TrainerApplicationsRepository(prisma);
const service = new TrainerApplicationsService(repository);
const controller = new TrainerApplicationsController(service);

export const trainerApplicationsRouter = Router();

trainerApplicationsRouter.use(authenticate, requirePasswordChangeCleared);
trainerApplicationsRouter.get("/mine", authorize(UserRole.USER), controller.getMine);
trainerApplicationsRouter.post("/", authorize(UserRole.USER), controller.submit);
trainerApplicationsRouter.get("/", authorize(UserRole.ADMIN), controller.list);
trainerApplicationsRouter.patch("/:id/review", authorize(UserRole.ADMIN), controller.review);
