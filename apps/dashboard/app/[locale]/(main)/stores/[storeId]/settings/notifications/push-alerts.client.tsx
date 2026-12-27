"use client";

import { useCallback, useEffect, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BellRing, LoaderCircle, Send } from "lucide-react";
import { Note, Row, Rows, SectionCard, SellerButton, Tag, Toggle } from "@/components/seller-ui";
import { PUSH_CATEGORIES, type PushCategory, type PushPrefs } from "@/lib/push/push-alerts.lib";
import {
  PUSH_DEVICE_EVENT,
  getDeviceSubscription,
  isPushCapable,
  subscribeDevice,
  unsubscribeDevice,
} from "@/lib/push/push-device.client";
import { savePushPrefsAction, savePushSubscriptionAction, sendTestPushAction } from "./push-alerts.server";

/** Categories with no notification type yet ("Soon" badge, switch disabled). Low stock arrived with F-10 (0125). */
const SOON: ReadonlySet<PushCategory> = new Set<PushCategory>([]);

type Support = "checking" | "unsupported" | "iosInstall" | "supported";

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Store settings › Phone alerts (ROADMAP.md F-06): turn push on or off for this
 * browser, and the per-type switches (shared by all the seller's devices).
 * On iOS, push works only in the installed app (iOS 16.4+), so Safari shows
 * an install hint instead of the button.
 */
export function PushAlertsSection({ publicKey, initialPrefs }: { publicKey: string; initialPrefs: PushPrefs }) {
  const t = useTranslations("pushAlerts");
  const [support, setSupport] = useState<Support>("checking");
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [prefs, setPrefs] = useState<PushPrefs>(initialPrefs);
  const [busy, startBusy] = useTransition();
  const [testing, startTesting] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!isPushCapable()) {
        if (!cancelled) setSupport(isIos() && !isStandalone() ? "iosInstall" : "unsupported");
        return;
      }
      setPermission(Notification.permission);
      try {
        const existing = await getDeviceSubscription();
        if (cancelled) return;
        setSubscription(existing);
        setSupport("supported");
        // Keep the saved device current (language, owner after an account switch).
        if (existing && Notification.permission === "granted") void savePushSubscriptionAction(existing.toJSON());
      } catch {
        if (!cancelled) setSupport("unsupported");
      }
    })();
    // The bell switch or the enable banner changed this device: follow it.
    const onDeviceChange = () => {
      setPermission(Notification.permission);
      void getDeviceSubscription()
        .then((current) => {
          if (!cancelled) setSubscription(current);
        })
        .catch(() => undefined);
    };
    if (isPushCapable()) window.addEventListener(PUSH_DEVICE_EVENT, onDeviceChange);
    return () => {
      cancelled = true;
      window.removeEventListener(PUSH_DEVICE_EVENT, onDeviceChange);
    };
  }, []);

  const turnOn = () =>
    startBusy(async () => {
      const result = await subscribeDevice(publicKey);
      setPermission(Notification.permission);
      if (!result.ok) {
        toast.error(t(`errors.${result.error === "unsupported" ? "generic" : result.error}`));
        return;
      }
      setSubscription(result.subscription);
      toast.success(t("turnedOn"));
    });

  const turnOff = () =>
    startBusy(async () => {
      const sub = subscription;
      if (!sub) return;
      if (await unsubscribeDevice(sub)) {
        setSubscription(null);
        toast.success(t("turnedOff"));
      } else {
        toast.error(t("errors.generic"));
      }
    });

  const sendTest = () =>
    startTesting(async () => {
      const result = await sendTestPushAction();
      if (result.success) toast.success(t("testSent"));
      else toast.error(t(`errors.${result.error === "generic" ? "testFailed" : result.error}`));
    });

  const setPref = useCallback(
    (category: PushCategory, value: boolean) => {
      const previous = prefs;
      const next = { ...prefs, [category]: value };
      setPrefs(next);
      void savePushPrefsAction(next).then((result) => {
        if (!result.success) {
          setPrefs(previous);
          toast.error(t(`errors.${result.error}`));
        }
      });
    },
    [prefs, t],
  );

  const on = Boolean(subscription) && permission === "granted";

  return (
    <SectionCard id="push-alerts" icon={BellRing} title={t("title")} description={t("description")}>
      {support === "checking" ? (
        <p className="text-[13px] text-(--s-muted)">{t("checking")}</p>
      ) : support === "iosInstall" ? (
        <Note>{t("iosHint")}</Note>
      ) : support === "unsupported" ? (
        <p className="text-[13px] text-(--s-muted)">{t("unsupported")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <b className="text-sm font-bold text-(--s-text)">{on ? t("statusOn") : t("statusOff")}</b>
            <div className="flex flex-wrap gap-2">
              {on ? (
                <>
                  <SellerButton variant="mini" size="xs" disabled={testing} onClick={sendTest}>
                    {testing ? <LoaderCircle className="animate-spin" /> : <Send className="rtl:-scale-x-100" />}
                    {t("sendTest")}
                  </SellerButton>
                  <SellerButton variant="mini" size="xs" disabled={busy} onClick={turnOff}>
                    {busy ? <LoaderCircle className="animate-spin" /> : null}
                    {t("turnOff")}
                  </SellerButton>
                </>
              ) : (
                <SellerButton variant="solid" size="sm" disabled={busy || permission === "denied"} onClick={turnOn}>
                  {busy ? <LoaderCircle className="animate-spin" /> : <BellRing />}
                  {t("turnOn")}
                </SellerButton>
              )}
            </div>
          </div>
          {permission === "denied" ? (
            <p className="text-[13px] text-destructive">{t("blocked")}</p>
          ) : null}
          <Rows>
            {PUSH_CATEGORIES.map((category) => {
              const soon = SOON.has(category);
              const id = `push-pref-${category}`;
              return (
                <Row
                  key={category}
                  title={
                    <>
                      {t(`types.${category}.title`)}
                      {soon ? <Tag>{t("soon")}</Tag> : null}
                    </>
                  }
                  description={t(`types.${category}.description`)}
                  end={
                    <Toggle
className="max-[600px]:min-h-10"
                      id={id}
                      aria-label={t(`types.${category}.title`)}
                      checked={prefs[category]}
                      disabled={soon}
                      onCheckedChange={(value) => setPref(category, value)}
                    />
                  }
                />
              );
            })}
          </Rows>
          <p className="text-pretty text-xs text-(--s-faint)">
            {t("allDevices")} {t("alwaysOn")}
          </p>
        </>
      )}
    </SectionCard>
  );
}
