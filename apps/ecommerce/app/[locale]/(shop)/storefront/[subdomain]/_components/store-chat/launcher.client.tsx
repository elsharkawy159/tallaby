"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "@/i18n/navigation";
import { chatShowsOn } from "@/lib/store-chat/chat-pages.lib";
import type { LauncherPlace } from "@/lib/store-chat/launcher-place.lib";
import type { LauncherSettings } from "@/lib/store-chat/launcher.server";

/** The chat itself: loaded the first time a shopper opens it, never with the page. */
const ChatPanel = dynamic(() => import("./panel.client"), { ssr: false });

export type LauncherLabels = { open: string; close: string; failed: string };

/**
 * Tallaby Chat's button on a store (ROADMAP.md F-206b). Side, place and colour
 * are plain CSS from the server, so nothing moves after the page loads.
 */
export function StoreChatLauncher({ pages, place, colors, labels }: { pages: LauncherSettings["pages"]; place: LauncherPlace; colors: { background: string; ink: string }; labels: LauncherLabels }) {
  const pathname = usePathname();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  // After the panel has closed: while its sheet is open, nothing behind it can take the focus.
  useEffect(() => {
    if (loaded && !open) button.current?.focus();
  }, [loaded, open]);
  if (!chatShowsOn(pages, pathname)) return null;

  return (
    <div style={{ "--sf-chat-bg": colors.background, "--sf-chat-ink": colors.ink } as React.CSSProperties} data-sf-motion="off">
      <button
        ref={button}
        type="button"
        className="sf-chat"
        aria-label={labels.open}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setLoaded(true);
          setOpen(true);
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.4 8.4 0 1 1 21 11.5z" />
          <path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01" />
        </svg>
      </button>
      {loaded && <ChatPanel open={open} onClose={close} place={place} labels={labels} />}
    </div>
  );
}
