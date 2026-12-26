"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BellOff, X } from "lucide-react";
import { IconButton, IconTile, SellerButton } from "@/components/seller-ui";
import { isPushCapable, refreshDeviceSubscription } from "@/lib/push/push-device.client";
import { isInstalledApp } from "@/lib/app/installed-app.client";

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

/**
 * Phone alerts on every app load (F-06). Permission already given: this device
 * is re-saved silently (last seen, language, owner). Blocked: a small card with
 * the steps to allow it in the phone's or browser's settings, since the system
 * prompt can't be shown again; "OK" hides it for this visit. Never asked yet:
 * nothing here. The system prompt no longer opens on first load (F-145a, P0 #9);
 * the home offers it from a card (PushOfferCard) once the seller has a real
 * order or finished setup.
 */
export function PushEnablePrompt({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("pushPrompt");
  const [denied, setDenied] = useState(false);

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
    }
    // "default": never asked here; the home's PushOfferCard asks when the seller taps it.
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
      className="fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-[440px] items-start gap-3 rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface) p-3.5 shadow-(--s-shadow-menu) min-[1021px]:bottom-5 print:hidden"
    >
      <IconTile icon={BellOff} tone="primary" className="size-10 shrink-0 rounded-[13px] [&_svg]:size-[18px]" />
      <div className="min-w-0 flex-1">
        <b className="block text-pretty text-(length:--s-fs-md) font-bold leading-normal text-(--s-ink)">{t("deniedTitle")}</b>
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
