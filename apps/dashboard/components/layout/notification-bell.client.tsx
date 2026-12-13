"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Bell, Check, CheckCheck, Settings2, X } from "lucide-react";
import { AnchoredSheet, IconButton, IconTile, Toggle } from "@/components/seller-ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { isChannelRefused } from "@workspace/ui/lib/realtime";
import {
  isLockedOrderNotification,
  notificationText,
  sellerNotificationHref,
  sellerNotificationValues,
  type NotificationFeed,
  type NotificationItem,
  type SellerNotificationType,
} from "@workspace/lib/notifications";
import { getSellerNotificationFeed, markSellerNotificationsReadAction } from "@/actions/notifications";
import { formatRelativeTime, formatWalletMoney } from "@/lib/i18n/format";
import { useEgpRate } from "@/components/egp-rate.client";
import { cn } from "@/lib/utils";
import { createClient } from "@/supabase/client";
import {
  SW_BELL_REFRESH,
  closeSystemNotifications,
  setAppBadge,
  subscribeDevice,
  unsubscribeDevice,
} from "@/lib/push/push-device.client";
import { usePushDevice } from "@/lib/push/use-push-device.client";
import { NOTIFICATION_LOOK, notificationDay } from "./notification-look.lib";
import { HEADER_ROUND_BUTTON } from "./header-button.lib";

type Feed = NotificationFeed<SellerNotificationType>;

// Realtime nudges are the main signal; polling only runs while the channel is
// not subscribed (a dropped or refused socket, or no browser session). Each
// poll is a server action that also pays the proxy auth (docs/egress-audit.md §10).
const POLL_MS = 60_000;

/**
 * The seller's feed, kept fresh by the `seller_notification` broadcast on the
 * seller's own `user:<id>` topic (0098), a slow poll while the tab is visible,
 * and a refetch when the tab comes back.
 */
function useSellerNotificationFeed(userId: string | null) {
  const [feed, setFeed] = useState<Feed | null>(null);

  const refresh = useCallback(async () => {
    try {
      setFeed(await getSellerNotificationFeed());
    } catch {
      // Signed out or offline: keep what is shown.
    }
  }, []);

  useEffect(() => {
    void refresh();

    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    let live = false;
    const timer = window.setInterval(() => {
      if (!live) onVisible();
    }, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    // public/sw.js: a push arrived or one was tapped on this device.
    const onWorkerMessage = (event: MessageEvent) => {
      if ((event.data as { type?: unknown } | null)?.type === SW_BELL_REFRESH) void refresh();
    };
    const worker = "serviceWorker" in navigator ? navigator.serviceWorker : null;
    worker?.addEventListener("message", onWorkerMessage);

    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    void (async () => {
      try {
        // The id comes from the server render; the channel's RLS (0098), not
        // this prop, decides who may join. getSession() only reads the cookie
        // (no Auth round trip) to skip the socket when there is no session;
        // setAuth() then hands realtime that session's access token.
        if (!userId) return;
        const { data } = await supabase.auth.getSession();
        if (cancelled || !data.session) return;
        await supabase.realtime.setAuth();
        if (cancelled) return;
        channel = supabase
          .channel(`user:${userId}`, { config: { private: true } })
          .on("broadcast", { event: "seller_notification" }, () => void refresh())
          .subscribe((status, error) => {
            live = status === "SUBSCRIBED";
            if (isChannelRefused(status, error) && channel) {
              void supabase.removeChannel(channel);
              channel = null;
            }
          });
      } catch {
        // Polling still keeps the bell current.
      }
    })();

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      worker?.removeEventListener("message", onWorkerMessage);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [refresh, userId]);

  // The installed app's icon badge follows the bell's unread count.
  const unreadCount = feed?.unreadCount;
  useEffect(() => {
    if (unreadCount !== undefined) setAppBadge(unreadCount);
  }, [unreadCount]);

  return { feed, setFeed, refresh };
}

const NOTIFICATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The bell and its panel (`.ntf`): anchored on desktop, a bottom sheet on phones. */
export function NotificationBell({
  userId,
  pushPublicKey,
  storeId,
}: {
  userId: string | null;
  pushPublicKey: string | null;
  /** The selected store: the settings button opens its Phone alerts page; none = /settings/notifications, which redirects. */
  storeId: string | null;
}) {
  const t = useTranslations("notifications");
  const { feed, setFeed, refresh } = useSellerNotificationFeed(userId);
  const [open, setOpen] = useState(false);
  const unread = feed?.unreadCount ?? 0;
  const markRead = useCallback(
    async (ids?: string[]) => {
      // Optimistic: the list updates now, the refetch settles the count.
      setFeed((current) => {
        if (!current) return current;
        const now = new Date().toISOString();
        const hits = (item: NotificationItem) => !item.readAt && (!ids || ids.includes(item.id));
        const marked = current.items.filter(hits).length;
        return {
          items: current.items.map((item) => (hits(item) ? { ...item, readAt: now } : item)),
          unreadCount: Math.max(0, current.unreadCount - marked),
        };
      });
      // Read here, so its phone notification goes too (all of them for "mark all read").
      closeSystemNotifications(ids);
      try {
        await markSellerNotificationsReadAction(ids);
      } finally {
        void refresh();
      }
    },
    [refresh, setFeed],
  );

  // Opened from a phone notification (`?n=<id>`, public/sw.js): mark that row read,
  // then drop `n` from the address without a navigation.
  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get("n");
    if (!id) return;
    url.searchParams.delete("n");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    if (NOTIFICATION_ID.test(id)) void markRead([id]);
  }, [markRead]);

  const groups = (["today", "yesterday", "older"] as const)
    .map((day) => ({ day, items: (feed?.items ?? []).filter((item) => notificationDay(item.createdAt) === day) }))
    .filter((group) => group.items.length > 0);

  return (
    <Tooltip>
      <AnchoredSheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) void refresh();
        }}
        label={t("title")}
        className="max-h-[min(620px,calc(100dvh-90px))] w-[400px]"
        trigger={
          <TooltipTrigger asChild>
            {/* Phones and tablets: round and bordered; desktop: plain. */}
            <IconButton
              aria-label={unread > 0 ? t("openUnread", { count: unread }) : t("open")}
              className={HEADER_ROUND_BUTTON}
            >
              <Bell />
              {unread > 0 && (
                <b className="absolute -end-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-[5px] font-montserrat text-[10.5px] font-extrabold text-(--tallaby-teal-900) shadow-[0_0_0_2px_var(--background)] tabular-nums">
                  {unread > 9 ? "9+" : unread}
                </b>
              )}
            </IconButton>
          </TooltipTrigger>
        }
      >
        <div className="flex shrink-0 items-center gap-1 pb-2 pe-2.5 ps-[18px] pt-3.5">
          <b className="min-w-0 flex-1 text-base font-bold text-(--s-ink)">{t("title")}</b>
          <button
            type="button"
            disabled={unread === 0}
            onClick={() => void markRead()}
            className="inline-flex h-8 cursor-pointer items-center gap-[5px] whitespace-nowrap rounded-[10px] px-2.5 text-xs font-bold text-(--s-link) transition-colors duration-150 hover:bg-(--s-hover) disabled:pointer-events-none disabled:opacity-40"
          >
            <CheckCheck aria-hidden className="size-[15px]" />
            {t("markAllRead")}
          </button>
          <IconButton asChild aria-label={t("settings")}>
            <Link
              href={storeId ? `/stores/${encodeURIComponent(storeId)}/settings/notifications` : "/settings/notifications"}
              onClick={() => setOpen(false)}
            >
              <Settings2 />
            </Link>
          </IconButton>
          <IconButton aria-label={t("close")} onClick={() => setOpen(false)} className="min-[601px]:hidden">
            <X />
          </IconButton>
        </div>
        <DeviceAlertsSwitch publicKey={pushPublicKey} />
        <div className="flex min-h-0 flex-1 flex-col gap-[3px] overflow-y-auto overscroll-contain px-2 pb-2 pt-1 [scrollbar-width:thin]">
          {feed === null ? (
            <p className="px-4 py-10 text-center text-[13px] text-(--s-subtle)">{t("loading")}</p>
          ) : feed.items.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-5 py-10 text-center">
              <Image src="/illustrations/empty/notifications.png" alt="" aria-hidden width={64} height={64} className="size-16 select-none" />
              <b className="mt-1 text-sm font-bold text-(--s-ink)">{t("emptyTitle")}</b>
              <p className="text-[12.5px] text-(--s-subtle)">{t("empty")}</p>
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.day} className="flex flex-col gap-[3px]">
                <p className="px-2.5 pb-1 pt-2.5 text-[11.5px] font-bold text-(--s-faint)">{t(group.day)}</p>
                <ul className="flex flex-col gap-[3px]">
                  {group.items.map((item) => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      onOpen={() => {
                        setOpen(false);
                        if (!item.readAt) void markRead([item.id]);
                      }}
                      onMarkRead={() => void markRead([item.id])}
                    />
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </AnchoredSheet>
      <TooltipContent>{t("title")}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Phone alerts on or off for THIS device, the same as Settings › Phone alerts
 * (push-device.client.ts). Hidden while push is off or not supported here.
 */
function DeviceAlertsSwitch({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("notifications");
  const tAlerts = useTranslations("pushAlerts");
  const device = usePushDevice(publicKey);
  const [busy, startBusy] = useTransition();
  if (!publicKey || !device.ready) return null;

  const toggle = (next: boolean) =>
    startBusy(async () => {
      if (next) {
        const result = await subscribeDevice(publicKey);
        if (result.ok) toast.success(tAlerts("turnedOn"));
        else toast.error(result.error === "denied" ? tAlerts("blocked") : tAlerts(`errors.${result.error === "unsupported" ? "generic" : result.error}`));
      } else if (await unsubscribeDevice(device.subscription)) {
        toast.success(tAlerts("turnedOff"));
      } else {
        toast.error(tAlerts("errors.generic"));
      }
    });

  return (
    <div className="mx-2 mb-1 flex shrink-0 items-center justify-between gap-3 rounded-xl bg-(--s-tint) px-2.5 py-2">
      <span className="min-w-0 text-[12.5px] font-semibold text-(--s-text)">{t("deviceSwitch")}</span>
      <Toggle
        aria-label={t("deviceSwitch")}
        checked={device.on}
        disabled={busy}
        onCheckedChange={toggle}
      />
    </div>
  );
}

function NotificationRow({
  item,
  onOpen,
  onMarkRead,
}: {
  item: NotificationItem<SellerNotificationType>;
  onOpen: () => void;
  onMarkRead: () => void;
}) {
  const t = useTranslations("notifications.types");
  const tBell = useTranslations("notifications");
  const locale = useLocale();
  const egpRate = useEgpRate();
  const values = sellerNotificationValues(item.data, (amount, currency) => formatWalletMoney(amount, currency, locale, egpRate));
  const href = sellerNotificationHref(item);
  // A message from the Tallaby team (0131) carries the admin's own title and text.
  const isMessage = item.type === "admin_message";
  // Orders locked (F-84): the server masked this new-order row, so it has no details to show.
  const textKey = isLockedOrderNotification(item) ? "order_locked" : item.type;
  const known = !isMessage && t.has(`${textKey}.title`);
  const title = isMessage
    ? notificationText(item.data, "title") || t("admin_message.fallbackTitle")
    : known
      ? t(`${textKey}.title`)
      : item.type;
  const body = isMessage ? notificationText(item.data, "body") : known ? t(`${textKey}.body`, values) : "";
  const unread = !item.readAt;
  const look = NOTIFICATION_LOOK[item.type] ?? { icon: Bell, tone: "primary" as const };
  // The whole row opens it; the link stretches over the row, under the mark-read button.
  const stretch = "text-start after:absolute after:inset-0 after:rounded-2xl";

  return (
    <li
      className={cn(
        "group/row relative flex gap-3 rounded-2xl p-2.5 transition-colors duration-150 max-[600px]:px-2.5 max-[600px]:py-3",
        unread
          ? "bg-accent-soft/60 hover:bg-accent-soft before:absolute before:start-0.5 before:top-[18px] before:size-1.5 before:rounded-full before:bg-accent"
          : "hover:bg-(--s-tint)",
      )}
    >
      <IconTile icon={look.icon} tone={look.tone} className="size-10 rounded-[13px] [&_svg]:size-[18px]" />
      <div className="min-w-0 flex-1">
        {isMessage && <span className="block text-[11px] font-bold text-(--s-link)">{t("admin_message.from")}</span>}
        {href ? (
          <Link
            href={href}
            onClick={onOpen}
            className={cn("block text-[13.5px] leading-normal text-(--s-text) no-underline hover:text-(--s-ink)", unread ? "font-bold" : "font-semibold", stretch)}
          >
            {title}
          </Link>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className={cn("block w-full cursor-pointer text-[13.5px] leading-normal text-(--s-text)", unread ? "font-bold" : "font-semibold", stretch)}
          >
            {title}
          </button>
        )}
        {body && (
          <p className={cn("mt-px text-pretty text-[12.5px] leading-[1.6] text-(--s-muted)", isMessage && "whitespace-pre-line break-words")}>
            {body}
          </p>
        )}
        <time dateTime={item.createdAt} className="mt-1.5 block text-[11.5px] text-(--s-faint)">
          {formatRelativeTime(item.createdAt, locale)}
        </time>
      </div>
      {unread && (
        <IconButton
          aria-label={tBell("markRead")}
          onClick={onMarkRead}
          className="z-[1] size-[30px] rounded-[9px] text-(--s-faint) opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100 pointer-coarse:opacity-100 max-[600px]:size-10 [&_svg]:size-[15px]"
        >
          <Check />
        </IconButton>
      )}
    </li>
  );
}
