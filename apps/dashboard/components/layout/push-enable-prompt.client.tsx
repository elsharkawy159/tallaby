"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BellOff, X } from "lucide-react";
import { IconButton, IconTile, SellerButton } from "@/components/seller-ui";
import { isPushCapable, refreshDeviceSubscription, subscribeDevice } from "@/lib/push/push-device.client";

/**
 * "OK" hides the blocked-notifications card until the app or tab is opened
 * again. sessionStorage lives as long as this tab or app window.
 */
const DISMISS_KEY = "tallaby:push-prompt-dismissed";

function dismissedThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed(): void {
  try {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Private mode: it shows again on the next page load.
  }
}

/** The installed app (Android TWA or a home-screen app), not a browser tab. */
function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * After sign-in (F-06): turns on phone alerts on this device with the
 * system's own "Allow notifications" prompt, shown as soon as the app opens,
 * with no banner of ours first (owner, 2026-12-10). Browsers that only allow
 * that prompt after a tap (Safari/iOS, Firefox) get it on the seller's first
 * tap anywhere in the app. Permission already given: this device is re-saved
 * silently on every app load (last seen, language, owner). Blocked: a small
 * card with the steps to allow it in the phone's or browser's settings, since
 * the system prompt can't be shown again; "OK" hides it for this visit.
 */
export function PushEnablePrompt({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("pushPrompt");
  const [denied, setDenied] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (!publicKey || !isPushCapable()) return;
    const permission = Notification.permission;
    if (permission === "granted") {
      void refreshDeviceSubscription(publicKey);
      return;
    }
    if (permission === "denied") {
      if (dismissedThisSession()) return;
      // Browser-only state (permission, sessionStorage), read once after mount so SSR markup stays empty.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDenied(true);
      return;
    }

    // "default": ask once per page load (the ref also covers Strict Mode's double effect).
    if (asked.current) return;
    asked.current = true;

    let cancelled = false;
    const events = ["pointerup", "keydown"] as const;
    const removeTapListeners = () => {
      for (const type of events) window.removeEventListener(type, askOnTap, true);
    };
    function askOnTap() {
      removeTapListeners();
      if (Notification.permission === "default") void subscribeDevice(publicKey!);
    }

    void subscribeDevice(publicKey).then(() => {
      // Still "default": the browser refused to show the prompt without a tap.
      if (cancelled || Notification.permission !== "default") return;
      for (const type of events) window.addEventListener(type, askOnTap, { capture: true });
    });

    return () => {
      cancelled = true;
      removeTapListeners();
    };
  }, [publicKey]);

  if (!denied || !publicKey) return null;

  const close = () => {
    rememberDismissed();
    setDenied(false);
  };

  return (
    <div
      role="region"
      aria-label={t("deniedTitle")}
      className="fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-[440px] items-start gap-3 rounded-[20px] border border-(--s-line) bg-(--s-surface) p-3.5 shadow-(--s-shadow-menu) min-[1021px]:bottom-5 print:hidden"
    >
      <IconTile icon={BellOff} tone="primary" className="size-10 shrink-0 rounded-[13px] [&_svg]:size-[18px]" />
      <div className="min-w-0 flex-1">
        <b className="block text-pretty text-[13.5px] font-bold leading-normal text-(--s-ink)">{t("deniedTitle")}</b>
        <p className="mt-0.5 text-pretty text-[12.5px] leading-[1.6] text-(--s-muted)">
          {isInstalledApp() ? t("deniedApp") : t("deniedBrowser")}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <SellerButton variant="mini" size="xs" onClick={close}>
            {t("ok")}
          </SellerButton>
        </div>
      </div>
      <IconButton aria-label={t("close")} onClick={close} className="size-8 shrink-0 rounded-[10px] [&_svg]:size-4">
        <X />
      </IconButton>
    </div>
  );
}
