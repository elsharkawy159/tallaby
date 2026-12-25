import { ago } from "@/components/admin-ui/format";

export type LastSignIn = { state: "known"; at: string } | { state: "never" } | { state: "unknown" };
export type LastOrder = { state: "known"; id: string; orderNumber: string; at: string } | { state: "none" } | { state: "unknown" };

/** The value on the seller page's cards. "Unknown" is a failed read, never "Never". */
export function lastSignInText(fact: LastSignIn, now?: number): string {
  if (fact.state === "known") return ago(fact.at, now);
  return fact.state === "never" ? "Never" : "Unknown";
}

export function lastOrderText(fact: LastOrder, now?: number): string {
  if (fact.state === "known") return ago(fact.at, now);
  return fact.state === "none" ? "None yet" : "Unknown";
}
