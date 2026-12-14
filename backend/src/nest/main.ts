import { env } from "../config/env.js";
import { createNestApplication } from "./app.factory.js";

async function bootstrap() {
  const app = await createNestApplication();
  await app.listen(env.PORT, "0.0.0.0");
  console.log(`NestJS API server running on http://localhost:${env.PORT}`);
}

void bootstrap();
