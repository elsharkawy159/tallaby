"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "@/i18n/navigation";
import { readPrivate, useLive } from "./live.client";

type Unread = { messages: number; notifications: number };
const NONE: Unread = { messages: 0, notifications: 0 };
let unread = NONE;
const watchers = new Set<() => void>();
const watch = (onChange: () => void) => {
  watchers.add(onChange);
  return () => void watchers.delete(onChange);
};

export const useUnread = () => useSyncExternalStore(watch, () => unread, () => NONE);

/** Keeps the numbers of the menu right. Once per page. */
export function UnreadWatcher() {
  return <Watch key={usePathname()} />;
}

function Watch() {
  useLive(async () => {
    const next = await readPrivate<Unread>("/api/unread");
    if (!next || (next.messages === unread.messages && next.notifications === unread.notifications)) return;
    unread = next;
    watchers.forEach((onChange) => onChange());
  }, 30_000);
  return null;
}
