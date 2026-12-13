import { headers } from "next/headers";
import { isAndroidUserAgent, shouldShowAppStep } from "./setup-checklist.lib";

/**
 * Whether this device may show "Get the app" (F-141; D5, owner 2026-12-13):
 * only on Android (read from the request's user agent; not on computers or
 * iPhones), and only until the seller first opens the dashboard in the Android
 * app or skips the card (`closed`: recordAppOpened, skipAppStep). The card also
 * waits for the product step (buildHomeSteps).
 */
export async function showAppStepFor(closed: boolean): Promise<boolean> {
  if (closed) return false;
  const userAgent = (await headers()).get("user-agent");
  return shouldShowAppStep({ android: isAndroidUserAgent(userAgent), closed });
}
