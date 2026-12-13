/**
 * The header's "Next step" button (owner, 2026-11-18). It replaced the guided
 * setup prompts (setup-prompts.*) in the layout: while the home setup isn't
 * finished it links to the first open required home step
 * (setup-checklist.lib.ts, same order: product, delivery, theme, identity,
 * wallet; the optional domain and SEO steps and the "Get the app" card are never
 * "next", F-145a), through the same `nextHomeStep` as the home's badge, so the
 * two always agree; once it is, the same slot opens the store in a new tab.
 */

import { STORE_SETUP_STEP_KEYS } from "@workspace/lib/sellers";
import { buildHomeSteps, nextHomeStep, type SetupFlags, type SetupStepKey } from "./setup-checklist.lib";

/** What the server says about the selected store's setup. */
export type SetupNextStep = { done: false; key: SetupStepKey; href: string } | { done: true };

/** What the header shows in the slot. */
export type HeaderSetupAction =
  | { kind: "step"; key: SetupStepKey; href: string }
  | { kind: "visit"; href: string }
  | null;

const HOME_STEP_KEYS: readonly SetupStepKey[] = STORE_SETUP_STEP_KEYS;

/** The first open required home step, in the home checklist's order, or done. */
export function pickSetupNextStep(flags: SetupFlags, storeId: string | null): SetupNextStep {
  // nextHomeStep never picks the app card, so this is the home's badge whatever the device.
  const next = nextHomeStep(buildHomeSteps(flags, storeId));
  return next && next.key !== "app" ? { done: false, key: next.key, href: next.href } : { done: true };
}

/** Next step while setup is open; "Visit store" once it is done and the store has a link; else nothing. */
export function headerSetupAction(next: SetupNextStep | null, storeHref: string | null): HeaderSetupAction {
  if (!next) return null;
  if (!next.done) return { kind: "step", key: next.key, href: next.href };
  return storeHref ? { kind: "visit", href: storeHref } : null;
}

/** A fresh open step is not asked again on a page change for this long. */
export const SETUP_STEP_RECHECK_MS = 60_000;
/** A finished setup shows nothing in the slot; it is asked again after this long. */
export const SETUP_DONE_RECHECK_MS = 10 * 60_000;

/**
 * Whether a page change asks /api/setup-next-step again (it ran on every page
 * change and was the dashboard's largest DB time). `last` is the answer on
 * screen and when it was fetched (or rendered by the layout). It asks when
 * that answer is old, and at once when the seller leaves the open step's own
 * page, where steps are usually done, so the button moves on as before. A
 * setup action (requestSetupPromptCheck) always asks, outside this check.
 */
export function shouldRecheckSetupStep(
  last: { next: SetupNextStep | null; at: number } | null,
  now: number,
  leftPath: string,
): boolean {
  if (!last) return true;
  const age = now - last.at;
  if (last.next?.done) return age >= SETUP_DONE_RECHECK_MS;
  if (age >= SETUP_STEP_RECHECK_MS) return true;
  const step = last.next?.href.split(/[?#]/)[0];
  return !!step && (leftPath === step || leftPath.startsWith(`${step}/`));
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
