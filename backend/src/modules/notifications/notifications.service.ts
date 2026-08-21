import { NotificationType } from "@prisma/client";
import { NotificationsRepository } from "./notifications.repository.js";

export class NotificationsService {
  constructor(private readonly repository: NotificationsRepository) {}

  list(userId: string) {
    return this.repository.findMany(userId);
  }

  markRead(id: string, userId: string) {
    return this.repository.markRead(id, userId);
  }

  markAllRead(userId: string) {
    return this.repository.markAllRead(userId);
  }

  create(data: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
  }) {
    return this.repository.create(data);
  }
}
