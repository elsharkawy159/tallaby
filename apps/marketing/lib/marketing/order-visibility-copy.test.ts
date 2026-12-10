import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Orders are never hidden since 2026-12-01 (`packages/lib/src/billing/order-lock.lib.ts`,
 * `ordersLocked` is always false). A first top-up keeps the store online and sends
 * campaigns; it doesn't "show" or "unlock" orders. Public copy must not say otherwise.
 *
 * The legal pages are owned by the founder and are left out on purpose.
 */
const MESSAGES = path.resolve(__dirname, "../../messages");
const OUT_OF_SCOPE = /^legal\./;

const files = [
  ...["ar.json", "en.json"].map((name) => path.join(MESSAGES, name)),
  ...readdirSync(path.join(MESSAGES, "marketing"))
    .filter((name) => name.endsWith(".json") && !OUT_OF_SCOPE.test(name))
    .map((name) => path.join(MESSAGES, "marketing", name)),
];

const STALE_CLAIMS = [
  /top-up[^".]*shows (?:every|your|all) orders?/i,
  /shows every order/i,
  /unlocks? (?:your |every |all )?orders/i,
  /يُ?ظهر أول شحن/,
];

describe("top-up copy and order visibility", () => {
  it.each(files.map((file) => [path.relative(MESSAGES, file), file]))("%s never says a top-up shows hidden orders", (_name, file) => {
    const text = readFileSync(file, "utf8");
    for (const claim of STALE_CLAIMS) expect(text, String(claim)).not.toMatch(claim);
  });
});
