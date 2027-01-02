"use client";

import { useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { adminNotificationHref, type AdminNotificationType, type NotificationItem } from "@workspace/lib/notifications";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { ago, dateTime } from "@/components/admin-ui/format";
import { describeAdminNotification } from "../_components/layout/notification-bell.lib";
import { useLiveNotifications } from "../_components/layout/notifications-live.client";
import { ProductBadge } from "../_components/layout/product-badge";

type Item = NotificationItem<AdminNotificationType>;

/** Loads the page's list again when something happened. Rendered on the first page only: later pages would move under the reader. */
export function ReloadOnNews() {
  const { version } = useLiveNotifications();
  const router = useRouter();
  const seen = useRef(version);
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    router.refresh();
  }, [version, router]);
  return null;
}

export function MarkAllRead() {
  const { feed, markRead } = useLiveNotifications();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending || !feed?.unreadCount}
      onClick={() =>
        start(async () => {
          await markRead();
          router.refresh();
        })
      }
    >
      <CheckCheck className="size-4" />
      Mark all read
    </Button>
  );
}

export function ActivityList({ items }: { items: Item[] }) {
  const { markRead } = useLiveNotifications();
  const router = useRouter();
  return (
    <ul className="divide-y border-t">
      {items.map((item) => (
        <ActivityRow
          key={item.id}
          item={item}
          onOpen={() => {
            if (!item.readAt) void markRead([item.id]).then(() => router.refresh());
          }}
        />
      ))}
    </ul>
  );
}

function ActivityRow({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const { title, body } = describeAdminNotification(item);
  const href = adminNotificationHref(item);
  const isNew = !item.readAt;
  const className = "flex w-full items-start gap-3 px-4 py-3 text-start transition-colors hover:bg-muted/60 sm:px-5";
  const content = (
    <>
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", isNew ? "bg-primary" : "bg-transparent")} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("text-sm", isNew && "font-semibold")}>
            {title}
            {isNew && <span className="sr-only"> (unread)</span>}
          </span>
          <ProductBadge item={item} />
        </span>
        {body && (
          <span className="mt-0.5 block text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
            {body}
          </span>
        )}
        <time dateTime={item.createdAt} className="mt-0.5 block text-xs text-muted-foreground" suppressHydrationWarning>
          {dateTime(item.createdAt)} · {ago(item.createdAt)}
        </time>
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} prefetch={false} onClick={onOpen} className={className}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={onOpen} className={className}>
          {content}
        </button>
      )}
    </li>
  );
}
