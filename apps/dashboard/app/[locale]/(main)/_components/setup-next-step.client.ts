"use client";

import { parseSetupNextStep, type SetupNextStep } from "./setup-next-step.lib";

/**
 * The selected store's next setup step, read once from /api/setup-next-step
 * (the header's own source, so the two agree). null when offline, signed out
 * or the answer isn't one we know (F-145f: the product toast and the store-live
 * dialog point at it).
 */
export async function fetchSetupNextStep(): Promise<SetupNextStep | null> {
  try {
    const response = await fetch("/api/setup-next-step", { cache: "no-store" });
    return response.ok ? parseSetupNextStep(await response.json()) : null;
  } catch {
    return null;
  }
}
