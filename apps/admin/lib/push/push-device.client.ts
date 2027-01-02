"use client";

import { useCallback, useEffect, useState } from "react";
import { removeAdminPushSubscriptionAction, saveAdminPushSubscriptionAction } from "@/actions/push";

/**
 * Alerts on THIS device (ROADMAP.md F-06e, F-215g): the one implementation used
 * by the notifications page, the card on Home, the bell and sign-out. Every
 * change fires DEVICE_EVENT, so the other places follow.
 */

const DEVICE_EVENT = "tallaby-admin:push-device-changed";

const isPushCapable = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const announce = () => window.dispatchEvent(new Event(DEVICE_EVENT));

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

const registerWorker = () => navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });

/** Subscribes this browser (permission already given) and saves it for the signed-in admin. */
async function subscribeAndSave(publicKey: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const registration = await registerWorker();
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));
  const saved = await saveAdminPushSubscriptionAction(subscription.toJSON());
  return saved.success ? { ok: true } : { ok: false, error: saved.error };
}

/** Asks for permission, then turns alerts on. Call it from a click: some browsers refuse otherwise. */
export async function turnOnAlerts(publicKey: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if ((await Notification.requestPermission()) !== "granted") {
      return { ok: false, error: "Alerts weren’t allowed. Allow notifications for this site in your browser settings." };
    }
    const result = await subscribeAndSave(publicKey);
    if (!result.ok) {
      const registration = await registerWorker();
      await (await registration.pushManager.getSubscription())?.unsubscribe().catch(() => undefined);
    }
    return result;
  } catch {
    return { ok: false, error: "Something went wrong. Try again." };
  } finally {
    announce();
  }
}

export async function turnOffAlerts(): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return true;
    // The browser first: even if the server can't be told, this device stays quiet.
    await subscription.unsubscribe();
    return (await removeAdminPushSubscriptionAction(subscription.endpoint)).success;
  } catch {
    return false;
  } finally {
    announce();
  }
}

/** Before signing out: this device stops getting alerts. Never holds the sign-out for longer than `timeoutMs`. */
export async function releaseDeviceBeforeLogout(timeoutMs = 1500): Promise<void> {
  if (!isPushCapable()) return;
  await Promise.race([turnOffAlerts(), new Promise((resolve) => window.setTimeout(resolve, timeoutMs))]);
}

/**
 * Alerts already allowed on this device: saves it again on each load (its owner
 * and keys stay current), subscribing again if the browser dropped it. No prompt.
 */
export function useKeepDeviceSaved(publicKey: string | null): void {
  useEffect(() => {
    if (!publicKey || !isPushCapable() || Notification.permission !== "granted") return;
    void (async () => {
      const registration = await registerWorker();
      // Turned off here on purpose: permission stays given, and it must stay off.
      if (!(await registration.pushManager.getSubscription())) return;
      await subscribeAndSave(publicKey);
    })().catch(() => undefined);
  }, [publicKey]);
}

export type PushDevice =
  | { kind: "checking" }
  | { kind: "unsupported" }
  | { kind: "ready"; permission: NotificationPermission; endpoint: string | null; on: boolean };

/** This device's alerts, kept in step with every other place that changes them. */
export function usePushDevice(): PushDevice {
  const [device, setDevice] = useState<PushDevice>({ kind: "checking" });

  const check = useCallback(async (): Promise<PushDevice> => {
    if (!isPushCapable()) return { kind: "unsupported" };
    try {
      const registration = await registerWorker();
      const subscription = await registration.pushManager.getSubscription();
      const permission = Notification.permission;
      const on = subscription !== null && permission === "granted";
      return { kind: "ready", permission, endpoint: subscription?.endpoint ?? null, on };
    } catch {
      return { kind: "unsupported" };
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = () => void check().then((next) => !cancelled && setDevice(next));
    run();
    window.addEventListener(DEVICE_EVENT, run);
    return () => {
      cancelled = true;
      window.removeEventListener(DEVICE_EVENT, run);
    };
  }, [check]);

  return device;
}
