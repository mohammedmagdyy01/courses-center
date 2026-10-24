import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { coursesRouter } from "./modules/courses/courses.routes.js";
import { categoriesRouter } from "./modules/categories/categories.routes.js";
import { enrollmentsRouter } from "./modules/enrollments/enrollments.routes.js";
import { paymentsRouter } from "./modules/payments/payments.routes.js";
import { progressRouter } from "./modules/progress/progress.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { statsRouter } from "./modules/stats/stats.routes.js";
import { trainerApplicationsRouter } from "./modules/trainer-applications/trainer-applications.routes.js";
import { adminInvitationsRouter } from "./modules/admin-invitations/admin-invitations.routes.js";
import { authenticate, authorize, requirePasswordChangeCleared } from "./middleware/auth.js";
import { UserRole } from "@prisma/client";
import { prisma } from "./lib/prisma.js";

export const app = express();

app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin === env.FRONTEND_URL) {
      callback(null, true);
      return;
    }
    callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());
app.use((request, response, next) => {
  const requestId = randomUUID();
  request.headers["x-request-id"] = requestId;
  response.setHeader("x-request-id", requestId);
  next();
});
app.use(morgan("dev"));

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});
app.get("/ready", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.json({ status: "ready", database: "ok" });
  } catch {
    response.status(503).json({ status: "not_ready", database: "unavailable" });
  }
});
app.use("/api/stats", authenticate, requirePasswordChangeCleared, authorize(UserRole.ADMIN), statsRouter);
app.use("/api/trainer-applications", trainerApplicationsRouter);
app.use("/api/admin-invitations", adminInvitationsRouter);

app.use("/api/auth", authRouter);
app.use("/api/admin", usersRouter);
app.use("/api/courses", coursesRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/enrollments", enrollmentsRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/progress", progressRouter);
app.use("/api/notifications", notificationsRouter);

app.use((_request, response) => {
  response.status(404).json({ message: "Route not found" });
});

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (error instanceof multer.MulterError) {
    response.status(400).json({ message: error.code === "LIMIT_FILE_SIZE" ? "Uploaded file is too large" : "Invalid file upload" });
    return;
  }
  next(error);
});

app.use(errorHandler);
