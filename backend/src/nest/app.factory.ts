import "reflect-metadata";
import cookieParser from "cookie-parser";
import type { CorsOptions } from "cors";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { env } from "../config/env.js";
import { AppModule } from "./app.module.js";
import { createGlobalValidationPipe } from "../common/validation/validation.pipe.js";

export async function createNestApplication() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const originPolicy: NonNullable<CorsOptions["origin"]> = (requestOrigin, callback) => {
    if (!requestOrigin || requestOrigin === env.FRONTEND_URL) {
      callback(null, true);
      return;
    }

    callback(null, false);
  };

  app.enableShutdownHooks();
  app.use(helmet());
  app.enableCors({
    origin: originPolicy,
    credentials: true,
  });
  app.use(express.json());
  app.use(cookieParser());
  app.use((request: Request, response: Response, next: NextFunction) => {
    const requestId = randomUUID();
    request.headers["x-request-id"] = requestId;
    response.setHeader("x-request-id", requestId);
    next();
  });
  app.use(morgan("dev"));
  app.useGlobalPipes(createGlobalValidationPipe());

  return app;
}
