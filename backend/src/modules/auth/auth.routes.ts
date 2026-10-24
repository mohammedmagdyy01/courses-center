import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { authenticate } from "../../middleware/auth.js";
import { AuthController } from "./auth.controller.js";
import { AuthRepository } from "./auth.repository.js";
import { AuthService } from "./auth.service.js";
import { authRateLimit, passwordResetRateLimit } from "../../middleware/rate-limit.js";

const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);
const authController = new AuthController(authService);

export const authRouter = Router();

authRouter.post("/register", authRateLimit, authController.register);
authRouter.post("/login", authRateLimit, authController.login);
authRouter.post("/verify-email", passwordResetRateLimit, authController.verifyEmail);
authRouter.post("/forgot-password", passwordResetRateLimit, authController.forgotPassword);
authRouter.post("/reset-password", passwordResetRateLimit, authController.resetPassword);
authRouter.get("/me", authenticate, authController.me);
authRouter.post("/change-password", authenticate, authController.changePassword);
authRouter.post("/logout", authenticate, authController.logout);
