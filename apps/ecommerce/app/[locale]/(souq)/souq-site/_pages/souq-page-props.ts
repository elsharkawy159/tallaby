/** A page's raw searchParams; the cached (clean URL) routes pass `{}`. */
export type SouqRawQuery = Record<string, string | string[] | undefined>;

/** The raw query as URLSearchParams, kept whole (utm_* too) for a redirect to another Souq URL. */
export function souqRedirectQuery(raw: SouqRawQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) params.append(key, v);
  }
  return params;
}
