/**
 * "Keep the seller's own colours and fonts" when a template is installed
 * (owner, 2026-12-08; ROADMAP.md F-139). A store's design system is
 * *untouched* while it is still exactly what a template wrote: the design
 * system of the template the store has now (the template alone or with one of
 * its niche editions, since the edition is not recorded on the install), or
 * the empty row a new store starts with. Only an untouched store takes the
 * new template's design system; any other store keeps its own.
 *
 * The whole design system is compared: colours, fonts (both languages), font
 * size and scale, container width, section spacing, corner radius, the
 * product stage and motion. Every one of them is something the seller can
 * change in Theme, so a change to any of them is the seller's own choice.
 * Pure; no database here.
 */
import { designSystemSchema, type DesignSystem } from "@workspace/store-sections";

const HEX_RE = /^#[0-9a-f]{3,8}$/i;

/** Sorted keys, no undefined values or empty objects, hex colours in lower case. */
function canonical(value: unknown): unknown {
  if (typeof value === "string") return HEX_RE.test(value) ? value.toLowerCase() : value;
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    const item = canonical((value as Record<string, unknown>)[key]);
    if (item === undefined || item === null) continue;
    if (typeof item === "object" && !Array.isArray(item) && Object.keys(item).length === 0) continue;
    out[key] = item;
  }
  return out;
}

/**
 * A design system as one comparable string, or null when it does not parse.
 * Unset and empty values count as "not set", so `motion: {}` and no motion
 * are the same, like the stored row (`motionColumn`).
 */
export function designSystemKey(ds: unknown): string | null {
  const parsed = designSystemSchema.safeParse(ds ?? {});
  return parsed.success ? JSON.stringify(canonical(parsed.data)) : null;
}

/** Is `current` the same design system as one of `candidates` (or the empty one a new store starts with)? */
export function isUntouchedDesignSystem(current: unknown, candidates: readonly unknown[]): boolean {
  const key = designSystemKey(current);
  if (key === null) return false;
  if (key === designSystemKey({})) return true;
  return candidates.some((candidate) => designSystemKey(candidate) === key);
}

/**
 * The design system an install writes. `current`: the store's (null: it has
 * none, so it gets the template's). `untouched`: the design systems the
 * store's current template would have written (`isUntouchedDesignSystem`).
 * `keep` is true when the store keeps its own.
 */
export function designSystemForInstall(
  current: DesignSystem | null,
  template: DesignSystem,
  untouched: readonly unknown[],
): { designSystem: DesignSystem; keep: boolean } {
  if (current && !isUntouchedDesignSystem(current, untouched)) return { designSystem: current, keep: true };
  return { designSystem: template, keep: false };
}
