import "reflect-metadata";
import cookieParser from "cookie-parser";
import type { CorsOptions } from "cors";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { createGlobalValidationPipe } from "./common/validation/validation.pipe.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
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
  app.enableCors({
    origin: originPolicy,
    credentials: true,
  });
  app.use(cookieParser());
  app.useGlobalPipes(createGlobalValidationPipe());
  await app.listen(port);
  console.log(`NestJS API server running on http://localhost:${port}`);
}

void bootstrap();
