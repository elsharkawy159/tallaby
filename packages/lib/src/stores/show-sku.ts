/**
 * Whether the store's product pages show the product code (ROADMAP.md F-173).
 * Pure, safe on the client. Saved in `stores.settings.showSku` (no migration);
 * off is the default and is stored as no key at all.
 */
export function parseShowSku(settings: unknown): boolean {
  return (settings as { showSku?: unknown } | null | undefined)?.showSku === true;
}
