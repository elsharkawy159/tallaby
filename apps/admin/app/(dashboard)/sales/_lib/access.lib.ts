/** What removing one access does, from what the person still has afterwards. */
import type { AccessHolder } from "./sales-pages.server";
import { COPY } from "./sales.copy";

export function removalText(holder: Pick<AccessHolder, "userId" | "permission" | "active">, holders: readonly Pick<AccessHolder, "userId" | "permission">[]): string {
  const text = COPY.access.removeText;
  const hasBoth = holders.some((one) => one.userId === holder.userId && one.permission !== holder.permission);
  if (!holder.active) return !hasBoth ? text.inactive : holder.permission === "sales.manage" ? text.inactiveKeepsPay : text.inactiveKeepsTeam;
  if (holder.permission === "sales.manage") return hasBoth ? text.nothing : text.team;
  return hasBoth ? text.payOnly : text.everything;
}
