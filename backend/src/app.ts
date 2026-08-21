import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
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

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(morgan("dev"));

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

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

app.use(errorHandler);
