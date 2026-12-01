import { isSwitchOn } from "@/lib/platform-switches.server";

/**
 * The `souq_indexable` platform switch (F-118g): off, or a missing row, keeps
 * every Souq page noindex. Read once per request (React `cache` in the app's
 * switch reader); an ISR page picks a flip up on its next revalidation.
 */
export function isSouqIndexable(): Promise<boolean> {
  return isSwitchOn("souq_indexable");
}
