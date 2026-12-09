"use client";

import { useCallback, useEffect, useState } from "react";
import { PUSH_DEVICE_EVENT, getDeviceSubscription, isPushCapable } from "./push-device.client";

export type PushDeviceState = {
  /** Push works in this browser, the VAPID key is set and the first check finished. */
  ready: boolean;
  permission: NotificationPermission;
  subscription: PushSubscription | null;
  /** Alerts are on for this device. */
  on: boolean;
};

const INITIAL: PushDeviceState = { ready: false, permission: "default", subscription: null, on: false };

/**
 * This device's phone alerts state, kept in step with every other place that
 * changes it (PUSH_DEVICE_EVENT from push-device.client.ts).
 */
export function usePushDevice(publicKey: string | null): PushDeviceState {
  const [state, setState] = useState<PushDeviceState>(INITIAL);

  const check = useCallback(async () => {
    if (!publicKey || !isPushCapable()) return;
    try {
      const subscription = await getDeviceSubscription();
      const permission = Notification.permission;
      setState({ ready: true, permission, subscription, on: Boolean(subscription) && permission === "granted" });
    } catch {
      // The worker couldn't register: keep it hidden.
    }
  }, [publicKey]);

  useEffect(() => {
    if (!publicKey || !isPushCapable()) return;
    let cancelled = false;
    const run = () => {
      if (!cancelled) void check();
    };
    run();
    window.addEventListener(PUSH_DEVICE_EVENT, run);
    return () => {
      cancelled = true;
      window.removeEventListener(PUSH_DEVICE_EVENT, run);
    };
  }, [check, publicKey]);

  return state;
}
