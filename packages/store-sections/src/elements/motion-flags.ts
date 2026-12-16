/**
 * Motion constants the client runtimes need, with no imports, so the reveal
 * runtime stays tiny (`elements/motion.ts` pulls in the settings schemas).
 * `motion.ts` re-exports all of them.
 */

/**
 * The motion v2 marker (docs/motion-v2-plan.md, owner decision 1): `defineDesign`
 * writes `props.motion: 2` on every design's root `section` node, and the
 * renderer draws it as `data-sf-mv="2"`. Only sections inserted from the
 * library or a template from now on carry it; trees saved before have no
 * marker and keep today's motion exactly (v1).
 */
export const MOTION_V2_PROP = "motion";
export const MOTION_V2_MARK = 2;
export const MOTION_V2_ATTR = "data-sf-mv";
/**
 * The same scope for code sections (F-148a): `data-sf-*` is reserved, so code
 * writes `data-tl-motion="2"` (the cleaner keeps only that value,
 * `code/code-actions.ts`) and gets every motion v2 rule and the v2 trigger.
 */
export const MOTION_V2_CODE_ATTR = "data-tl-motion";
/** Both v2 scopes as attribute selectors, code first (so a rule's tree selector ends right before its block). */
export const MOTION_V2_SCOPES = [`[${MOTION_V2_CODE_ATTR}="${MOTION_V2_MARK}"]`, `[${MOTION_V2_ATTR}="${MOTION_V2_MARK}"]`] as const;

/** True when a section root node asks for motion v2. */
export function isMotionV2(props: Record<string, unknown> | null | undefined): boolean {
  return props?.[MOTION_V2_PROP] === MOTION_V2_MARK;
}

/** How much longer (or shorter) every reveal runs at each Theme › Animations speed (`--sf-speed`). */
export const REVEAL_SPEED_FACTOR = { slow: 1.6, normal: 1, fast: 0.6 } as const;
