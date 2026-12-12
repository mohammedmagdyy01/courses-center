import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { TrainerApplicationsService } from "./trainer-applications.service.js";

@Injectable()
export class TrainerApplicationDemoCleanupWorker implements OnModuleInit, OnModuleDestroy {
  private interval: ReturnType<typeof setInterval> | undefined;

  constructor(
    @Inject(TrainerApplicationsService)
    private readonly trainerApplications: TrainerApplicationsService,
  ) {}

  onModuleInit(): void {
    this.interval = setInterval(() => void this.runCleanup(), 60_000);
    this.interval.unref();
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval);
  }

  private async runCleanup(): Promise<void> {
    try {
      await this.trainerApplications.cleanupPendingDemoAssets();
    } catch {
      console.error(JSON.stringify({
        level: "error",
        event: "trainer_application_demo_cleanup_scan_failed",
      }));
    }
  }
}
