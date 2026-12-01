import "reflect-metadata";
import cookieParser from "cookie-parser";
import type { CorsOptions } from "cors";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { createGlobalValidationPipe } from "./common/validation/validation.pipe.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const port = Number(process.env.NEST_PORT ?? 4001);
  const frontendOrigin = process.env.FRONTEND_URL ?? "http://localhost:3000";
  const originPolicy: NonNullable<CorsOptions["origin"]> = (requestOrigin, callback) => {
    if (!requestOrigin || requestOrigin === frontendOrigin) {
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
  await app.listen(port);
  console.log(`NestJS API server running on http://localhost:${port}`);
}

void bootstrap();
