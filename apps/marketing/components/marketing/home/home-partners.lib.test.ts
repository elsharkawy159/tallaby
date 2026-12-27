import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APPS } from "@workspace/apps";
import { STORE_PAYMENT_METHODS } from "@workspace/lib/payments/store-methods";
import { drawn, ORBIT_RINGS, orbitPosition, PARTNER_GROUPS, type Partner } from "./home-partners.lib";

const live = APPS.filter((app) => app.status === "live");
const group = (id: (typeof PARTNER_GROUPS)[number]["id"]): readonly Partner[] => PARTNER_GROUPS.find((entry) => entry.id === id)!.partners;
const all = PARTNER_GROUPS.flatMap((entry): readonly Partner[] => entry.partners);

describe("home integrations orbit", () => {
  it("shows live apps only, each one once", () => {
    const liveIds = new Set(live.map((app) => app.id));
    expect(all.filter((partner) => partner.app && !liveIds.has(partner.app))).toEqual([]);
    expect(new Set(all.map((partner) => partner.id)).size).toBe(all.length);
  });

  it("counts every live payment method and gateway", () => {
    const methods = STORE_PAYMENT_METHODS.filter((method) => method.status === "live").map((method) => method.key);
    // Tallaby Pay has its own switch and section, so it isn't counted here.
    const gateways = live.filter((app) => app.mechanism === "gateway" && app.id !== "tallaby_pay").map((app) => app.id);
    expect(group("payments").flatMap((partner) => partner.method ?? []).sort()).toEqual([...methods].sort());
    expect(group("payments").flatMap((partner) => partner.app ?? []).sort()).toEqual([...gateways].sort());
  });

  it("counts every live shipping company, and the seller's own riders", () => {
    const carriers = live.filter((app) => app.category === "shipping").map((app) => app.id);
    expect(group("shipping").flatMap((partner) => partner.app ?? []).sort()).toEqual([...carriers, "own_riders"].sort());
  });

  it("puts every drawn logo on one circle", () => {
    const onRings = ORBIT_RINGS.flatMap((ring) => ring.partners.map((partner) => partner.id));
    expect([...onRings].sort()).toEqual(
      drawn(all)
        .map((partner) => partner.id)
        .sort(),
    );
  });

  it("has a file for every logo", () => {
    const files = drawn(all).flatMap(({ mark }) => ("src" in mark ? [mark.src] : []));
    expect(files.filter((file) => !existsSync(path.join(process.cwd(), "public", file)))).toEqual([]);
  });

  it("spaces logos evenly, clockwise from the top", () => {
    expect([0, 1, 2, 3].map((index) => orbitPosition(index, 4, 0))).toEqual([
      { left: "50.000%", top: "0.000%" },
      { left: "100.000%", top: "50.000%" },
      { left: "50.000%", top: "100.000%" },
      { left: "0.000%", top: "50.000%" },
    ]);
  });
});
