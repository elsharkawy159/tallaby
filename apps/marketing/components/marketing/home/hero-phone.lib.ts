import type { GalleryEntry } from "@/lib/marketing/templates.lib";
import type { HeroPhoneShot } from "./hero-phone-shot.lib";
import { pickHomeTemplates } from "./home-templates.lib";

// The browser-side helpers live in hero-phone-shot.lib.ts, which imports nothing: this file reaches
// the whole template catalog, so a client component must never import it.
export { HERO_PHONE_SCREEN_RATIO, type HeroPhoneShot, heroPhoneTourSeconds, pickHeroPhoneShot } from "./hero-phone-shot.lib";

/** How many shots the page sends to the hero phone: about one per industry. */
export const HERO_PHONE_SHOT_COUNT = 10;

/**
 * The shots the hero phone chooses from (owner, 2026-11-17): templates of
 * different industries that have a phone screenshot, one random design each
 * (pickHomeTemplates). The page is rebuilt once a minute, so the browser makes
 * the final pick (pickHeroPhoneShot): a different template on every load.
 */
export function heroPhoneShots(
  entries: readonly GalleryEntry[],
  count: number = HERO_PHONE_SHOT_COUNT,
  random: () => number = Math.random,
): HeroPhoneShot[] {
  const withPhoneShot = entries.filter((entry) => entry.shot?.mobile);
  return pickHomeTemplates(withPhoneShot, count, random).map((entry) => {
    const { src, width, height } = entry.shot!.mobile!;
    return { src, width, height };
  });
}
