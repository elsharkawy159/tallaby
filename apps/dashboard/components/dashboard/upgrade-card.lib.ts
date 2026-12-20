/**
 * The sidebar's "Upgrade to Plus" card can be hidden for 2 weeks with its X
 * (owner, 2026-12-14). A cookie, so the server leaves the card out and it never
 * flashes on load; it expires by itself and the card comes back.
 */
export const UPGRADE_CARD_COOKIE = "tallaby_pro_card_hidden";
export const UPGRADE_CARD_HIDE_SECONDS = 14 * 24 * 60 * 60;

/** Client only: remember the dismissal for 2 weeks. */
export function hideUpgradeCard(): void {
  document.cookie = `${UPGRADE_CARD_COOKIE}=1; Max-Age=${UPGRADE_CARD_HIDE_SECONDS}; Path=/; SameSite=Lax`;
}
