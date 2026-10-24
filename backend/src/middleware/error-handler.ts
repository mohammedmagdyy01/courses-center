import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/app-error.js";

export const errorHandler: ErrorRequestHandler = (error, request, response) => {
  if (error instanceof ZodError) {
    response.status(400).json({ message: "Validation failed", issues: error.issues });
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({ message: error.message });
    return;
  }

  const errorDetails = error instanceof Error ? { name: error.name, message: error.message, stack: error.stack } : { error };
  console.error(JSON.stringify({
    level: "error",
    event: "unhandled_request_error",
    method: request.method,
    path: request.originalUrl,
    requestId: request.header("x-request-id") ?? null,
    ...errorDetails,
  }));
  response.status(500).json({
    message: process.env.NODE_ENV === "production" ? "Internal server error" : error instanceof Error ? error.message : "Internal server error",
  });
};
