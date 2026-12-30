/**
 * The selected store's next setup step: the first open required home step
 * (setup-checklist.lib.ts, same order: product, delivery, theme, identity,
 * wallet; the optional domain and SEO steps are never "next"), through the same
 * `nextHomeStep` as the home's badge, so the two always agree. The "store is
 * live" dialog, the saved-product toast and the top-up page point at it. The
 * header's own button is gone (owner, 2026-12-30).
 */

import { STORE_SETUP_STEP_KEYS } from "@workspace/lib/sellers";
import { buildHomeSteps, nextHomeStep, type SetupFlags, type SetupStepKey } from "./setup-checklist.lib";

/** What the server says about the selected store's setup. */
export type SetupNextStep = { done: false; key: SetupStepKey; href: string } | { done: true };

const HOME_STEP_KEYS: readonly SetupStepKey[] = STORE_SETUP_STEP_KEYS;

/** The first open required home step, in the home checklist's order, or done. */
export function pickSetupNextStep(flags: SetupFlags, storeId: string | null): SetupNextStep {
  const next = nextHomeStep(buildHomeSteps(flags, storeId));
  return next ? { done: false, key: next.key, href: next.href } : { done: true };
}

/**
 * The /api/setup-next-step body, checked before use: a known step key and a
 * dashboard path (one leading slash, never `//host`), else null.
 */
export function parseSetupNextStep(value: unknown): SetupNextStep | null {
  if (!value || typeof value !== "object") return null;
  const body = value as { done?: unknown; key?: unknown; href?: unknown };
  if (body.done === true) return { done: true };
  if (body.done !== false) return null;
  if (typeof body.key !== "string" || !(HOME_STEP_KEYS as readonly string[]).includes(body.key)) return null;
  if (typeof body.href !== "string" || !/^\/(?![/\\])/.test(body.href)) return null;
  return { done: false, key: body.key as SetupStepKey, href: body.href };
}
