import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { UsersController } from "./users.controller.js";
import { UsersRepository } from "./users.repository.js";
import { UsersService } from "./users.service.js";

const usersRepository = new UsersRepository(prisma);
const usersService = new UsersService(usersRepository);
const usersController = new UsersController(usersService);

export const usersRouter = Router();

usersRouter.use(authenticate, requirePasswordChangeCleared, authorize(UserRole.ADMIN));
usersRouter.get("/", usersController.listUsers);
usersRouter.get("/trainers", usersController.listTrainers);
usersRouter.post("/trainers", usersController.createTrainer);
usersRouter.get("/:id", usersController.getUserById);
usersRouter.patch("/:id", usersController.updateUser);
usersRouter.patch("/trainers/:id", usersController.updateTrainer);
usersRouter.delete("/:id", usersController.deleteUser);
