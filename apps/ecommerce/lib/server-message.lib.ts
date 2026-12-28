/**
 * What an action's answer tells the shopper. Server actions mostly answer in English: `known` holds
 * the page's own words for the answers worth explaining, and on a page in another language any
 * other English text is swapped for `fallback`, which says less but can be read. A text with
 * letters outside English was translated already and is kept.
 */
export function readableMessage(
  message: string | null | undefined,
  fallback: string,
  locale: string,
  known: Record<string, string> = {},
): string {
  if (!message) return fallback;
  if (Object.hasOwn(known, message)) return known[message]!;
  return locale === "en" || /[^\P{L}A-Za-z]/u.test(message) ? message : fallback;
}
