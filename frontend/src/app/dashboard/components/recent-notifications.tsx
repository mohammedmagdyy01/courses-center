import Link from "next/link";
import { Alert, Badge, Card, EmptyState, LoadingState } from "@/components/ui";
import { getNotificationIcon } from "@/services/notifications";
import type { Notification } from "@/types/notification";

type RecentNotificationsProps = {
  notifications: Notification[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

export function RecentNotifications({
  notifications,
  loading,
  error,
  onRetry,
}: RecentNotificationsProps) {
  return (
    <section aria-labelledby="recent-notifications-title">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-label font-semibold text-primary">From your learning space</p>
          <h2 id="recent-notifications-title" className="mt-1 text-h3 font-semibold text-foreground">
            Recent updates
          </h2>
        </div>
        <Link href="/notifications" className="shrink-0 text-sm font-semibold text-primary hover:underline hover:underline-offset-4">
          View all
        </Link>
      </div>

      {loading ? (
        <Card padding="lg">
          <LoadingState label="Loading updates..." />
        </Card>
      ) : error ? (
        <Alert variant="error" title="Updates could not be loaded">
          <p>{error}</p>
          <button type="button" onClick={onRetry} className="mt-3 font-semibold underline underline-offset-4">
            Try again
          </button>
        </Alert>
      ) : !notifications?.length ? (
        <EmptyState
          title="You’re all caught up"
          description="New course and account updates will appear here."
          className="px-5 py-8"
        />
      ) : (
        <div className="space-y-3">
          {notifications.slice(0, 3).map((notification) => (
            <Card
              key={notification.id}
              padding="md"
              className={notification.readAt ? "" : "border-s-4 border-s-accent"}
            >
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="mt-0.5 text-lg">{getNotificationIcon(notification.type)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-foreground">{notification.title}</h3>
                    {!notification.readAt && <Badge variant="accent">Unread</Badge>}
                  </div>
                  <p className="mt-1 text-sm leading-6 text-text-secondary">{notification.message}</p>
                  <time dateTime={notification.createdAt} className="mt-2 block text-xs text-text-secondary">
                    {formatDate(notification.createdAt)}
                  </time>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
