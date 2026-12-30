"use client";

import { logout, switchAccount } from "@/actions/auth";
import { releaseDeviceBeforeLogout } from "@/lib/push/push-device.client";

/**
 * Signs out after turning off this device's phone alerts, so the next person
 * on this phone or browser gets none of the account's alerts. The push step is
 * capped at about 1.5 s and its errors are ignored. Use it at every sign-out button.
 */
export async function logoutWithDevice(): Promise<void> {
  await releaseDeviceBeforeLogout().catch(() => undefined);
  await logout();
}

/** Leaves this account for the login page, with the same phone alerts step as a sign-out. */
export async function switchAccountWithDevice(): Promise<void> {
  await releaseDeviceBeforeLogout().catch(() => undefined);
  await switchAccount();
}
