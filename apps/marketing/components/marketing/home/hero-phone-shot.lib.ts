/**
 * The hero phone's browser-side helpers. This file imports nothing on purpose:
 * `hero-phone.client.tsx` uses it, and `hero-phone.lib.ts` reaches the whole
 * template catalog (`@workspace/store-sections/templates`), which once put 3.5 MB
 * of JavaScript on tallaby.com's home page.
 */

/** A template's phone screenshot, as the hero phone needs it (nothing else goes to the browser). */
export type HeroPhoneShot = { src: string; width: number; height: number };

/** The phone screen's height over its width (9:19). */
export const HERO_PHONE_SCREEN_RATIO = 19 / 9;

/** One of the shots from a random number in 0..1 (`Math.random()`); null when there is none. */
export function pickHeroPhoneShot<T>(shots: readonly T[], random: number): T | null {
  if (!shots.length) return null;
  return shots[Math.min(shots.length - 1, Math.max(0, Math.floor(random * shots.length)))]!;
}

/**
 * Seconds the phone takes to scroll its shot one way: about 5 s per screen of
 * page below the first, 12–30 s (owner, 2026-11-17: slow and smooth).
 */
export function heroPhoneTourSeconds(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 12;
  const below = height / width / HERO_PHONE_SCREEN_RATIO - 1;
  return Math.round(Math.min(30, Math.max(12, below * 5)) * 10) / 10;
}
