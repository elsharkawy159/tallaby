import { headers } from "next/headers";
import { isIosUserAgent, shouldShowAppStep } from "./setup-checklist.lib";

/**
 * Whether the home setup leads with "Get the app" (F-141, owner 2026-12-12):
 * not on an iPhone or iPad (there is no iOS app; read from the request's
 * user agent) and only until the seller first opens the dashboard in the
 * Android app or skips the card (`closed`: recordAppOpened, skipAppStep).
 */
export async function showAppStepFor(closed: boolean): Promise<boolean> {
  if (closed) return false;
  const userAgent = (await headers()).get("user-agent");
  return shouldShowAppStep({ ios: isIosUserAgent(userAgent), closed });
}
