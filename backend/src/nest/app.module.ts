import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { HttpExceptionFilter } from "./http-exception.filter.js";
import { AdminInvitationsModule } from "./modules/admin-invitations/admin-invitations.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { CategoriesModule } from "./modules/categories/categories.module.js";
import { CoursesModule } from "./modules/courses/courses.module.js";
import { NotificationsModule } from "./modules/notifications/notifications.module.js";
import { PaymentsModule } from "./modules/payments/payments.module.js";
import { EnrollmentsModule } from "./modules/enrollments/enrollments.module.js";
import { ProgressModule } from "./modules/progress/progress.module.js";
import { StatsModule } from "./modules/stats/stats.module.js";
import { TrainerApplicationsModule } from "./modules/trainer-applications/trainer-applications.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { UsersModule } from "./modules/users/users.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    CategoriesModule,
    CoursesModule,
    NotificationsModule,
    PaymentsModule,
    EnrollmentsModule,
    ProgressModule,
    StatsModule,
    TrainerApplicationsModule,
    AdminInvitationsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule {}
