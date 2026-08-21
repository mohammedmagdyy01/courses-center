import { Router } from "express";
import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "../../middleware/auth.js";
import { CategoriesController } from "./categories.controller.js";
import { CategoriesRepository } from "./categories.repository.js";
import { CategoriesService } from "./categories.service.js";

const categoriesRepository = new CategoriesRepository(prisma);
const categoriesService = new CategoriesService(categoriesRepository);
const categoriesController = new CategoriesController(categoriesService);

export const categoriesRouter = Router();

categoriesRouter.use(authenticate, requirePasswordChangeCleared);
categoriesRouter.get("/", categoriesController.list);
categoriesRouter.get("/:id", categoriesController.getById);
categoriesRouter.post("/", authorize(UserRole.ADMIN), categoriesController.create);
categoriesRouter.patch("/:id", authorize(UserRole.ADMIN), categoriesController.update);
categoriesRouter.delete("/:id", authorize(UserRole.ADMIN), categoriesController.delete);
