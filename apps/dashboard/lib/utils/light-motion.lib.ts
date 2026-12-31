/**
 * Phones and tablets (the shell's 1020px breakpoint) and anyone who asked for
 * reduced motion: script-drawn motion (charts, confetti) is left out or cut
 * down. The CSS side is "Motion" in app/globals.css.
 */
const LIGHT_MOTION_QUERY = "(max-width: 1020px), (prefers-reduced-motion: reduce)";

export function prefersLightMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia(LIGHT_MOTION_QUERY).matches;
}
