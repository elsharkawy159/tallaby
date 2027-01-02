"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { getAdminNotificationFeed, markAdminNotificationsReadAction } from "@/actions/notifications";

/**
 * The newest notifications, the unread count and today's numbers, read once per
 * tab for the bell, the menu and the notifications page (ROADMAP.md F-215).
 *
 * The server says when something happened (app/api/notifications/stream); the tab
 * then reads the feed, at most once every few seconds however many orders come
 * in. A tab that hears no beat asks once a minute instead. A hidden tab closes
 * its connection and asks nothing.
 */
export type AdminFeed = Awaited<ReturnType<typeof getAdminNotificationFeed>>;

const STEP_MS = 10_000;
/** The server beats every 25 seconds while news arrives. */
const QUIET_MS = 60_000;
const POLL_MS = 60_000;
/** With live news this only catches what a dropped connection missed, and midnight. */
const SAFETY_MS = 5 * 60_000;
/** A burst of events is one read. */
const GATHER_MS = 1_000;
const MIN_GAP_MS = 5_000;

interface LiveNotifications {
  feed: AdminFeed | null;
  /** Goes up with each read that found news: what a page watches to load itself again. */
  version: number;
  /** People with dashboard.tallaby.com open now; null while the number isn't known. */
  online: number | null;
  refresh: () => Promise<AdminFeed | null>;
  /** Marks these read, or everything without ids. */
  markRead: (ids?: string[]) => Promise<void>;
}

const Context = createContext<LiveNotifications | null>(null);

export function useLiveNotifications(): LiveNotifications {
  const value = useContext(Context);
  if (!value) throw new Error("useLiveNotifications needs NotificationsLiveProvider");
  // The menu and the pages stream in and hydrate after the provider: the feed may be here
  // already, while their HTML was made without it. The first render has to match that HTML.
  const hydrated = useSyncExternalStore(neverChanges, () => true, () => false);
  return hydrated ? value : { ...value, feed: null, online: null };
}

const neverChanges = () => () => {};

export function NotificationsLiveProvider({ children }: { children: ReactNode }) {
  const [feed, setFeed] = useState<AdminFeed | null>(null);
  const [version, setVersion] = useState(0);
  const [online, setOnline] = useState<number | null>(null);
  const readAt = useRef(0);

  const refresh = useCallback(async (): Promise<AdminFeed | null> => {
    readAt.current = Date.now();
    try {
      const next = await getAdminNotificationFeed();
      setFeed(next);
      return next;
    } catch {
      // Signed out or offline: keep what is shown.
      return null;
    }
  }, []);

  useEffect(() => {
    let source: EventSource | null = null;
    let heardAt = 0;
    let countedAt = 0;
    let waiting: ReturnType<typeof setTimeout> | null = null;

    const onNews = () => {
      heardAt = Date.now();
      if (waiting) return;
      const wait = Math.max(GATHER_MS, readAt.current + MIN_GAP_MS - Date.now());
      waiting = setTimeout(() => {
        waiting = null;
        void refresh().then((next) => next && setVersion((current) => current + 1));
      }, wait);
    };
    const connect = () => {
      if (source && source.readyState !== EventSource.CLOSED) return;
      source = new EventSource("/api/notifications/stream");
      source.onmessage = onNews;
      source.addEventListener("beat", () => {
        heardAt = Date.now();
      });
      source.addEventListener("online", (event) => {
        const count = Number((event as MessageEvent<string>).data);
        if (!Number.isInteger(count)) return;
        countedAt = Date.now();
        setOnline(count);
      });
    };
    const disconnect = () => {
      source?.close();
      source = null;
      heardAt = 0;
      if (waiting) clearTimeout(waiting);
      waiting = null;
    };
    const onVisible = () => {
      if (document.hidden) return disconnect();
      connect();
      if (Date.now() - readAt.current > MIN_GAP_MS) void refresh();
    };
    const timer = setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      // The server repeats the count with each beat: an old one is no longer true.
      if (now - countedAt >= QUIET_MS) setOnline(null);
      const hears = now - heardAt < QUIET_MS;
      // A refused connection doesn't try again by itself.
      if (!hears) connect();
      if (now - readAt.current >= (hears ? SAFETY_MS : POLL_MS)) void refresh();
    }, STEP_MS);

    document.addEventListener("visibilitychange", onVisible);
    onVisible();
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      disconnect();
    };
  }, [refresh]);

  const markRead = useCallback(
    async (ids?: string[]) => {
      // The list changes now; the next read settles the count.
      setFeed((current) => {
        if (!current) return current;
        const now = new Date().toISOString();
        const marked = (item: AdminFeed["items"][number]) => !item.readAt && (!ids || ids.includes(item.id));
        const count = ids ? current.items.filter(marked).length : current.unreadCount;
        return {
          ...current,
          items: current.items.map((item) => (marked(item) ? { ...item, readAt: now } : item)),
          unreadCount: Math.max(0, current.unreadCount - count),
        };
      });
      try {
        await markAdminNotificationsReadAction(ids);
      } finally {
        void refresh();
      }
    },
    [refresh],
  );

  const value = useMemo(() => ({ feed, version, online, refresh, markRead }), [feed, version, online, refresh, markRead]);
  return <Context value={value}>{children}</Context>;
}
