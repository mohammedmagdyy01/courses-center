import { Controller, Get, Inject, Res } from "@nestjs/common";
import type { Response } from "express";
import { AppService } from "./app.service.js";

@Controller()
export class AppController {
  constructor(@Inject(AppService) private readonly appService: AppService) {}

  @Get("health")
  getHealth() {
    return this.appService.getHealth();
  }

  @Get("ready")
  async getReadiness(@Res({ passthrough: true }) response: Response) {
    const isReady = await this.appService.isReady();
    response.status(isReady ? 200 : 503);
    return isReady
      ? { status: "ready", database: "ok" }
      : { status: "not_ready", database: "unavailable" };
  }
}
