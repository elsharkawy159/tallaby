/** Maps a list a few items at a time, in order: a preview of 50 orders must not take every database connection. */
export async function mapFew<T, R>(items: readonly T[], run: (item: T) => Promise<R>, atOnce = 5): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += atOnce) out.push(...(await Promise.all(items.slice(i, i + atOnce).map(run))));
  return out;
}
