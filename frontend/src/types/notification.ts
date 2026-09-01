export type Notification = {
  id: string;
  userId: string;
  type: "ENROLLMENT_CREATED" | "PAYMENT_VERIFIED" | "PAYMENT_REJECTED" | "COURSE_COMPLETED";
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
};

export type NotificationsResponse = {
  notifications: Notification[];
};
