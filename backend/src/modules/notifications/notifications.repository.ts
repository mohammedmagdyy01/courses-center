import { Prisma, PrismaClient } from "@prisma/client";

export class NotificationsRepository {
  constructor(private readonly database: PrismaClient) {}

  findMany(userId: string) {
    return this.database.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  create(data: Prisma.NotificationUncheckedCreateInput) {
    return this.database.notification.create({ data });
  }

  markRead(id: string, userId: string) {
    return this.database.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  markAllRead(userId: string) {
    return this.database.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
