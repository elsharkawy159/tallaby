import { renderLiquid } from "./liquid.server";

/**
 * `renderLiquid`, once more when only the time limit stopped it, as the live
 * store does (`renderCodeOutput`): on a busy computer a template's first render
 * can pass 50 ms. A template that is really slow fails again.
 */
export function renderAsLive(...args: Parameters<typeof renderLiquid>): ReturnType<typeof renderLiquid> {
  const result = renderLiquid(...args);
  return result.error?.code === "time_limit" ? renderLiquid(...args) : result;
}
