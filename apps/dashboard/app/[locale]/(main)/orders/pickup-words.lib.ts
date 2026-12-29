/**
 * A pickup order (0232, ROADMAP.md F-194) moves through the same steps as a
 * delivery, under other names: "Out for delivery" reads "Ready for pickup".
 * Each messages group keeps those names in its own `pickup` block, only for
 * the words that change.
 */
type Translate = { (key: string, values?: Record<string, string>): string; has: (key: string) => boolean };

export function orderWord(t: unknown, pickup: boolean | undefined, key: string, values?: Record<string, string>): string {
  const translate = t as Translate;
  const own = `pickup.${key}`;
  return translate(pickup && translate.has(own) ? own : key, values);
}
