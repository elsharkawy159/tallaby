import { cacheLife } from "next/cache";
import { getTallabyPaySettings } from "@workspace/lib/tallaby-pay/server";

const READ_TIMEOUT_MS = 3000;

export type TallabyPayFacts = { live: boolean; feePercent: string };

/** The `cacheLife` profiles (next.config.mjs) a page may keep the facts for. */
export type TallabyPayRefresh = "minute" | "tenMinutes" | "threeHours" | "day";

/** 300 bps → "3", 250 → "2.5". */
export function feePercentText(feeBps: number): string {
  return String(Math.round(feeBps) / 100);
}

/**
 * What a page may say about Tallaby Pay: whether it is open
 * (`tallaby_pay_live`) and its current fee, from the same settings checkout
 * snapshots. Never in @workspace/cache (as settings.server.ts asks): each page
 * keeps it as long as it kept the whole page before Cache Components, which the
 * caller names (`refresh`: the home page `minute`, apps.tallaby.com
 * `tenMinutes`, /pricing `threeHours`, llms.txt `day`). Null when it can't be read in time, so the
 * section hides rather than guess.
 */
export async function getTallabyPayFacts(refresh: TallabyPayRefresh): Promise<TallabyPayFacts | null> {
  "use cache";
  // One literal per profile: cacheLife's overloads are typed by name.
  if (refresh === "minute") cacheLife("minute");
  else if (refresh === "tenMinutes") cacheLife("tenMinutes");
  else if (refresh === "threeHours") cacheLife("threeHours");
  else cacheLife("day");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const settings = await Promise.race([
      getTallabyPaySettings(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no answer in ${READ_TIMEOUT_MS} ms`)), READ_TIMEOUT_MS);
      }),
    ]);
    return { live: settings.live, feePercent: feePercentText(settings.feeBps) };
  } catch (error) {
    console.error("[marketing] tallaby pay settings failed", error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
