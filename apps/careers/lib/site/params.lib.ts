import type { AddressParams } from "./jobs.lib";

/** A page's `searchParams` as URLSearchParams; of a name given twice, the first. */
export function toUrlParams(params: AddressParams): URLSearchParams {
  const result = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) result.set(name, first);
  }
  return result;
}
