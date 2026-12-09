"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BellOff, BellRing, LoaderCircle, X } from "lucide-react";
import { IconButton, IconTile, SellerButton } from "@/components/seller-ui";
import { isPushCapable, refreshDeviceSubscription, subscribeDevice } from "@/lib/push/push-device.client";

/** "Later" hides the banner for 7 days on this browser. */
const DISMISS_KEY = "tallaby:push-prompt-dismissed-at";
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

function dismissedRecently(): boolean {
  try {
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < DISMISS_MS;
  } catch {
    return false;
  }
}

function rememberDismissed(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Private mode: it shows again next time.
  }
}

/** The installed app (Android TWA or a home-screen app), not a browser tab. */
function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

type View = "hidden" | "ask" | "denied";

/**
 * After sign-in (F-06): a one-tap banner to turn on phone alerts on this
 * device. Permission already given: this device is re-saved silently on every
 * app load (last seen, language, owner), with no banner. Blocked: short steps
 * to allow it in the phone's or browser's settings. Both can be put off for 7 days.
 */
export function PushEnablePrompt({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("pushPrompt");
  const tAlerts = useTranslations("pushAlerts");
  const [view, setView] = useState<View>("hidden");
  const [busy, startBusy] = useTransition();

  useEffect(() => {
    if (!publicKey || !isPushCapable()) return;
    const permission = Notification.permission;
    if (permission === "granted") {
      void refreshDeviceSubscription(publicKey);
      return;
    }
    if (dismissedRecently()) return;
    // Browser-only state (permission, localStorage), read once after mount so SSR markup stays empty.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setView(permission === "denied" ? "denied" : "ask");
  }, [publicKey]);

  if (view === "hidden" || !publicKey) return null;

  const later = () => {
    rememberDismissed();
    setView("hidden");
  };

  const enable = () =>
    startBusy(async () => {
      const result = await subscribeDevice(publicKey);
      if (result.ok) {
        setView("hidden");
        toast.success(tAlerts("turnedOn"));
        return;
      }
      if (result.error === "denied") {
        setView(Notification.permission === "denied" ? "denied" : "hidden");
        if (Notification.permission !== "denied") rememberDismissed();
        return;
      }
      toast.error(tAlerts(`errors.${result.error === "unsupported" ? "generic" : result.error}`));
    });

  const denied = view === "denied";

  return (
    <div
      role="region"
      aria-label={denied ? t("deniedTitle") : t("title")}
      className="fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-[440px] items-start gap-3 rounded-[20px] border border-(--s-line) bg-(--s-surface) p-3.5 shadow-(--s-shadow-menu) min-[1021px]:bottom-5 print:hidden"
    >
      <IconTile icon={denied ? BellOff : BellRing} tone="primary" className="size-10 shrink-0 rounded-[13px] [&_svg]:size-[18px]" />
      <div className="min-w-0 flex-1">
        <b className="block text-pretty text-[13.5px] font-bold leading-normal text-(--s-ink)">
          {denied ? t("deniedTitle") : t("title")}
        </b>
        {denied ? (
          <p className="mt-0.5 text-pretty text-[12.5px] leading-[1.6] text-(--s-muted)">
            {isInstalledApp() ? t("deniedApp") : t("deniedBrowser")}
          </p>
        ) : null}
        <div className="mt-2.5 flex flex-wrap gap-2">
          {denied ? (
            <SellerButton variant="mini" size="xs" onClick={later}>
              {t("ok")}
            </SellerButton>
          ) : (
            <>
              <SellerButton variant="solid" size="sm" disabled={busy} onClick={enable}>
                {busy ? <LoaderCircle className="animate-spin" /> : <BellRing />}
                {t("enable")}
              </SellerButton>
              <SellerButton variant="mini" size="sm" disabled={busy} onClick={later}>
                {t("later")}
              </SellerButton>
            </>
          )}
        </div>
      </div>
      <IconButton aria-label={t("close")} onClick={later} className="size-8 shrink-0 rounded-[10px] [&_svg]:size-4">
        <X />
      </IconButton>
    </div>
  );
}
