"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "@/i18n/navigation";
import { chatShowsOn } from "@/lib/store-chat/chat-pages.lib";
import type { LauncherSettings } from "@/lib/store-chat/launcher.server";

/** The chat itself: loaded the first time a shopper opens it, never with the page. */
const ChatPanel = dynamic(() => import("./panel.client"), { ssr: false });

type LauncherProps = Pick<LauncherSettings, "pages" | "side" | "theme"> & { colors: { background: string; ink: string }; labels: { open: string; close: string; failed: string }; children: ReactNode };

/**
 * Tallaby Chat's button on a store (ROADMAP.md F-206b). Side, place and colour
 * are plain CSS from the server, so nothing moves after the page loads. `children`:
 * what the button shows, drawn on the server too.
 */
export function StoreChatLauncher({ pages, side, theme, colors, labels, children }: LauncherProps) {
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
        {children}
      </button>
      {loaded && <ChatPanel open={open} onClose={close} side={side} theme={theme} labels={labels} />}
    </div>
  );
}
