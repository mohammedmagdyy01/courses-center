import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { CoursesController } from "./courses.controller.js";
import { CoursesRepository } from "./courses.repository.js";
import { CoursesService } from "./courses.service.js";

const coursesRepository = new CoursesRepository(prisma);
const coursesService = new CoursesService(coursesRepository);
const coursesController = new CoursesController(coursesService);

export const coursesRouter = Router();

coursesRouter.use(authenticate, requirePasswordChangeCleared);
coursesRouter.get("/", coursesController.list);
coursesRouter.get("/:id", coursesController.getById);
coursesRouter.post("/", authorize(UserRole.ADMIN, UserRole.TRAINER), coursesController.create);
coursesRouter.patch(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.TRAINER),
  coursesController.update,
);
coursesRouter.delete(
  "/:id",
  authorize(UserRole.ADMIN, UserRole.TRAINER),
  coursesController.delete,
);
