"use client";

import {
  removePushSubscriptionAction,
  savePushSubscriptionAction,
  type PushActionResult,
} from "@/app/[locale]/(main)/stores/[storeId]/settings/notifications/push-alerts.server";

/**
 * Phone alerts on THIS device (ROADMAP.md F-06): the one implementation used by
 * Settings › Phone alerts, the bell's switch, the enable banner and sign-out.
 * The registration is public/sw.js at scope "/" (same as sw-register.client.tsx).
 * Every change fires PUSH_DEVICE_EVENT so the other places update their switch.
 */

export const PUSH_DEVICE_EVENT = "tallaby:push-device-changed";

/** Messages between the dashboard tabs and public/sw.js. */
export const SW_BELL_REFRESH = "tallaby:bell-refresh";

export function isPushCapable(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

export function registerPushWorker(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

/** This browser's current push subscription, or null (also when push isn't supported). */
export async function getDeviceSubscription(): Promise<PushSubscription | null> {
  if (!isPushCapable()) return null;
  const registration = await registerPushWorker();
  return registration.pushManager.getSubscription();
}

function announce(): void {
  window.dispatchEvent(new Event(PUSH_DEVICE_EVENT));
}

export type SubscribeResult =
  | { ok: true; subscription: PushSubscription }
  | { ok: false; error: "denied" | "unsupported" | Exclude<PushActionResult, { success: true }>["error"] };

/**
 * Asks for permission (when needed), subscribes and saves this device for the
 * signed-in seller. Some browsers (Safari/iOS, Firefox) show the permission
 * prompt only from a tap; elsewhere it can run on app open.
 */
export async function subscribeDevice(publicKey: string): Promise<SubscribeResult> {
  if (!isPushCapable()) return { ok: false, error: "unsupported" };
  try {
    const permission =
      Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") {
      announce();
      return { ok: false, error: "denied" };
    }
    const registration = await registerPushWorker();
    await navigator.serviceWorker.ready;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));
    const saved = await savePushSubscriptionAction(subscription.toJSON());
    if (!saved.success) {
      await subscription.unsubscribe().catch(() => undefined);
      announce();
      return { ok: false, error: saved.error };
    }
    announce();
    return { ok: true, subscription };
  } catch {
    return { ok: false, error: "generic" };
  }
}

/**
 * Permission already granted: re-saves this device on each app load (keeps
 * last_seen, language and owner current), subscribing again if the browser
 * dropped the subscription. No prompt, no UI; errors are ignored.
 */
export async function refreshDeviceSubscription(publicKey: string): Promise<void> {
  if (!isPushCapable() || Notification.permission !== "granted") return;
  try {
    const registration = await registerPushWorker();
    await navigator.serviceWorker.ready;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));
    await savePushSubscriptionAction(subscription.toJSON());
    announce();
  } catch {
    // Offline, or the browser refused: the banner or the settings page can retry.
  }
}

/** Turns alerts off on this device: forgets it on the server, then in the browser. */
export async function unsubscribeDevice(subscription?: PushSubscription | null): Promise<boolean> {
  const sub = subscription ?? (await getDeviceSubscription().catch(() => null));
  if (!sub) return true;
  try {
    await removePushSubscriptionAction(sub.endpoint);
    await sub.unsubscribe();
    return true;
  } catch {
    return false;
  } finally {
    announce();
  }
}

/**
 * Before signing out: stop this device getting the account's alerts. Never
 * takes longer than `timeoutMs`, so sign-out never hangs.
 */
export async function releaseDeviceBeforeLogout(timeoutMs = 1500): Promise<void> {
  if (!isPushCapable()) return;
  await Promise.race([
    unsubscribeDevice().catch(() => false),
    new Promise((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

/** Closes this device's system notifications for these bell ids (all of them when omitted). */
export function closeSystemNotifications(ids?: string[]): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.controller?.postMessage({ type: "tallaby:close-notifications", ...(ids ? { ids } : {}) });
}

/** The installed app's icon badge. Feature-detected; errors are ignored. */
export function setAppBadge(count: number): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0) void nav.setAppBadge?.(count)?.catch(() => undefined);
    else void nav.clearAppBadge?.()?.catch(() => undefined);
  } catch {
    // Not supported.
  }
}
