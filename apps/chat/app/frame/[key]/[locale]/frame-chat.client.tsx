"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import type { ChatParts } from "@workspace/store-chat-ui";
import { ChatWindow, type ChatWindowProps } from "@workspace/store-chat-ui/window";
import { priceText } from "@/lib/price-text.lib";
import { visitorFetch } from "@/lib/visitor.lib";
import { FRAME_MESSAGES } from "@/widget/widget.types";

const tell = (message: string) => {
  // No secret in it, and only the website this frame is allowed on can be listening.
  if (window.parent !== window) window.parent.postMessage(message, "*");
};

type Props = Pick<ChatWindowProps, "theme" | "labels"> & { chatKey: string; locale: "ar" | "en"; colors: { background: string; ink: string }; off: string | null };

export function FrameChat({ chatKey, locale, theme, labels, colors, off }: Props) {
  const [open, setOpen] = useState(true);
  const [request] = useState(() => (typeof window === "undefined" ? undefined : visitorFetch(chatKey)));
  const close = useCallback(() => {
    setOpen(false);
    tell(FRAME_MESSAGES.close);
  }, []);

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source === window.parent && event.data === FRAME_MESSAGES.open) setOpen(true);
    };
    window.addEventListener("message", listen);
    tell(FRAME_MESSAGES.ready);
    return () => window.removeEventListener("message", listen);
  }, []);

  // Numbers for the seller. Not in the preview on our own pages, and a lost one doesn't matter.
  const count = useCallback(
    (event: "opened" | "clicked") => {
      if (window.parent === window || document.referrer.startsWith(window.location.origin)) return;
      request?.(`/api/frame/${chatKey}/event`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event }), keepalive: true }).catch(() => undefined);
    },
    [chatKey, request],
  );
  useEffect(() => {
    if (!off) count("opened");
  }, [count, off]);

  const parts = useMemo<ChatParts>(
    () => ({
      // The product's own page takes the place of the store page the chat is on.
      Link: ({ children, onClick, ...link }) => (
        <a
          {...link}
          onClick={(event) => {
            count("clicked");
            onClick?.(event);
          }}
          target="_top"
          rel="noopener"
        >
          {children}
        </a>
      ),
      // eslint-disable-next-line @next/next/no-img-element -- the store's own photo, at its own address
      Photo: ({ src }) => <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />,
      Price: ({ value, currency }) => <span dir="auto">{priceText(value, currency, locale)}</span>,
      ordersPath: null,
    }),
    [locale, count],
  );

  return (
    <div style={{ "--sf-chat-bg": colors.background, "--sf-chat-ink": colors.ink } as CSSProperties}>
      {off ? (
        <main className="grid h-dvh place-items-center bg-white p-6 text-center text-sm text-[#16211f]">
          <div className="flex flex-col gap-4">
            <p>{off}</p>
            <button type="button" onClick={close} className="min-h-11 cursor-pointer rounded-full border border-current px-5 font-semibold">
              {labels.close}
            </button>
          </div>
        </main>
      ) : (
        <ChatWindow framed open={open} onClose={close} side="right" theme={theme} labels={labels} route={`/api/frame/${chatKey}`} locale={locale} parts={parts} request={request} />
      )}
    </div>
  );
}
