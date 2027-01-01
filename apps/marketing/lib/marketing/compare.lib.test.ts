import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  alternativeCompetitors,
  alternativesPath,
  alternativeRobots,
  COMPARE_GROUPS,
  COMPARE_PUBLIC,
  compareLinkTargets,
  compareRobots,
  compareSlug,
  comparisonTable,
  competitorSources,
  COMPETITORS,
  factsAreFresh,
  factsCheckedOn,
  findCompetitorBySlug,
  isComparePublic,
  keyRows,
  MAX_FACT_AGE_DAYS,
  MIN_VERIFIED_FACTS,
  publicAlternatives,
  publicCompetitors,
  publishableCompetitors,
  verifiedFactCount,
  type Competitor,
} from "./compare.lib";
import { COMPETITOR_PRICES, COPY_VARS, competitorPriceUsdCents, formatNativeCompetitorPrice, marketingPriceVars, PRICE_NAMES, PRICE_TOKENS } from "./pricing.lib";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ROW_IDS = new Set(COMPARE_GROUPS.flatMap((group) => group.rows.map((row) => row.id)));

describe("competitor data", () => {
  it("gives every fact a known row, a status, an official https source (or a descriptive note) and an ISO date", () => {
    for (const competitor of COMPETITORS) {
      for (const [row, fact] of Object.entries(competitor.facts)) {
        const where = `${competitor.id}.${row}`;
        expect(ROW_IDS.has(row as never), where).toBe(true);
        expect(["y", "n", "p"], where).toContain(fact!.status);
        expect(fact!.checkedOn, where).toMatch(ISO);
        if (fact!.mark === "descriptive") expect(fact!.source.length, where).toBeGreaterThan(10);
        else expect(fact!.source, where).toMatch(/^https:\/\/\S+$/);
      }
    }
  });

  it("uses unique ids, slugs and names", () => {
    const ids = COMPETITORS.map((competitor) => competitor.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(compareSlug({ id })).toMatch(/^tallaby-vs-[a-z0-9-]+$/);
    for (const competitor of COMPETITORS) expect(competitor.arabicNames.length, competitor.id).toBeGreaterThan(0);
  });

  it("prices every competitor price token it uses, each with a source and a date", () => {
    for (const competitor of COMPETITORS) {
      for (const key of competitor.prices) {
        const price = COMPETITOR_PRICES[key];
        expect(price, key).toBeTruthy();
        expect(price.source, key).toMatch(/^https:\/\//);
        expect(price.checkedOn, key).toMatch(ISO);
        expect(Number.isInteger(price.minor), key).toBe(true);
      }
    }
  });

  it("has a comparison for each of the six researched competitors", () => {
    const built = publishableCompetitors().map((competitor) => competitor.id);
    expect(built).toEqual(expect.arrayContaining(["easyorders", "shopify", "woocommerce", "expandcart", "salla", "zid"]));
  });

  it("states at least one thing each competitor does that Tallaby doesn't, or does only partly", () => {
    const tallaby = new Map(COMPARE_GROUPS.flatMap((group) => group.rows.map((row) => [row.id, row.tallaby] as const)));
    for (const competitor of publishableCompetitors()) {
      const ahead = Object.entries(competitor.facts).some(([row, fact]) => fact!.status === "y" && tallaby.get(row as never) !== "y");
      expect(ahead, competitor.id).toBe(true);
    }
  });
});

describe("gating", () => {
  const thin: Competitor = {
    id: "x",
    category: "eg",
    latin: "X",
    arabicNames: ["اكس"],
    publish: true,
    facts: { freePlan: { status: "y", source: "https://x.example/pricing", checkedOn: "2026-11-10", mark: "official" } },
    prices: [],
    moveSteps: "excel-import",
  };
  const thirdParty: Competitor = {
    ...thin,
    id: "y",
    facts: Object.fromEntries(["freePlan", "monthly", "cod", "templates", "domain"].map((row) => [row, { status: "y", source: "https://blog.example/", checkedOn: "2026-11-10", mark: "third-party" }])),
  };

  it("counts only official facts toward the threshold", () => {
    expect(verifiedFactCount(thirdParty)).toBe(0);
    expect(publishableCompetitors([thin, thirdParty])).toEqual([]);
    for (const competitor of publishableCompetitors()) expect(verifiedFactCount(competitor)).toBeGreaterThanOrEqual(MIN_VERIFIED_FACTS);
    expect(findCompetitorBySlug("tallaby-vs-x")).toBeUndefined();
  });

  it("keeps everything unpublic with the switch off", () => {
    expect(publicCompetitors(false)).toEqual([]);
    for (const competitor of publishableCompetitors()) expect(isComparePublic(competitor, false)).toBe(false);
  });

  it("makes a page noindex exactly when it isn't public under the current switch", () => {
    for (const competitor of publishableCompetitors()) {
      const open = isComparePublic(competitor, COMPARE_PUBLIC);
      expect(compareRobots(competitor), competitor.id).toEqual(open ? undefined : { index: false, follow: false });
    }
    expect(compareRobots()).toEqual(publicCompetitors(COMPARE_PUBLIC).length ? undefined : { index: false, follow: false });
  });

  it("releases only competitors with publish on when the switch flips", () => {
    const released = publicCompetitors(true).map((competitor) => competitor.id);
    for (const competitor of publishableCompetitors()) expect(released.includes(competitor.id), competitor.id).toBe(competitor.publish);
  });

  it("links only public comparisons from a public hub, and every built one from a preview hub", () => {
    const hubOpen = publicCompetitors(COMPARE_PUBLIC).length > 0;
    expect(compareLinkTargets()).toEqual(hubOpen ? publicCompetitors() : publishableCompetitors());
  });
});

describe("tables and sources", () => {
  it("shows only rows with a fact, and no empty group", () => {
    const groups = comparisonTable({ facts: { freePlan: { status: "y", source: "https://x.example", checkedOn: "2026-11-10", mark: "official" } } });
    expect(groups).toHaveLength(1);
    expect(groups[0]!.rows.map((row) => row.id)).toEqual(["freePlan"]);
  });

  it("lists each source once with its oldest read date, and shows the oldest date on the page", () => {
    const facts = {
      freePlan: { status: "y", source: "https://x.example/a", checkedOn: "2026-11-10", mark: "official" },
      monthly: { status: "y", source: "https://x.example/a", checkedOn: "2026-11-08", mark: "official" },
      cod: { status: "y", source: "https://x.example/b", checkedOn: "2026-11-09", mark: "official" },
      domain: { status: "n", source: "What it plainly is", checkedOn: "2026-11-01", mark: "descriptive" },
    } as const;
    expect(competitorSources({ facts, prices: [] })).toEqual([
      { url: "https://x.example/a", checkedOn: "2026-11-08" },
      { url: "https://x.example/b", checkedOn: "2026-11-09" },
    ]);
    expect(factsCheckedOn({ facts, prices: [] })).toBe("2026-11-01");
  });
});

describe("alternatives", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const asked = ["shopify", "easyorders", "vondera", "wuilt", "youcan", "salla", "woocommerce", "wix", "zid", "squarespace", "expandcart"];

  it("builds a page for every platform the owner asked for, each with enough official facts", () => {
    expect(alternativeCompetitors().map((competitor) => competitor.id).sort()).toEqual([...asked].sort());
    for (const competitor of alternativeCompetitors()) expect(verifiedFactCount(competitor), competitor.id).toBeGreaterThanOrEqual(MIN_VERIFIED_FACTS);
  });

  it("doesn't need the detailed comparison to be released, but closes with stale facts or the switch off", () => {
    for (const competitor of alternativeCompetitors()) {
      const lastDay = Date.parse(`${factsCheckedOn(competitor)}T00:00:00Z`) + MAX_FACT_AGE_DAYS * DAY;
      const ids = (on: boolean, now: number) => publicAlternatives(on, now).map((other) => other.id);
      expect(ids(true, lastDay), competitor.id).toContain(competitor.id);
      expect(ids(true, lastDay + DAY), competitor.id).not.toContain(competitor.id);
      expect(ids(false, lastDay), competitor.id).toEqual([]);
      expect(alternativesPath(competitor, lastDay), competitor.id).toBe(`/alternatives/${competitor.id}`);
      expect(alternativeRobots(competitor, lastDay + DAY), competitor.id).toEqual({ index: false, follow: false });
    }
  });

  it("gives the five new platforms no comparison page of their own", () => {
    for (const id of ["vondera", "wuilt", "youcan", "wix", "squarespace"]) expect(findCompetitorBySlug(`tallaby-vs-${id}`), id).toBeUndefined();
  });

  it("keeps the short table short, and always shows something the other platform does better", () => {
    for (const competitor of alternativeCompetitors()) {
      const rows = keyRows(competitor);
      expect(rows.length, competitor.id).toBeGreaterThanOrEqual(4);
      expect(rows.length, competitor.id).toBeLessThanOrEqual(8);
      expect(rows.some((row) => row.competitor === "y" && row.tallaby !== "y"), competitor.id).toBe(true);
    }
  });
});

describe("competitor price tokens", () => {
  it("joins the price tokens, so copy never writes a competitor's number", () => {
    for (const key of Object.keys(COMPETITOR_PRICES)) {
      expect(PRICE_NAMES).toContain(key);
      expect(PRICE_TOKENS[key as keyof typeof PRICE_TOKENS]).toBe(`{${key}}`);
    }
  });

  it("converts dollars and riyals like our own prices, and shows EGP list prices and percentages as published", () => {
    expect(competitorPriceUsdCents({ minor: 2700, currency: "USD" })).toBe(2700);
    expect(competitorPriceUsdCents({ minor: 37_500, currency: "SAR" })).toBe(10_000);
    expect(competitorPriceUsdCents({ minor: 59_900, currency: "EGP" })).toBeNull();
    expect(formatNativeCompetitorPrice({ minor: 59_900, currency: "EGP" }, "en")).toBe("599 EGP");
    expect(formatNativeCompetitorPrice({ minor: 112_860, currency: "EGP" }, "ar")).toBe("⁦1,128.60⁩ جنيه");
    expect(formatNativeCompetitorPrice({ minor: 200, currency: "percent" }, "en")).toBe("2%");
    const vars = marketingPriceVars(50, "ar", { isolate: false });
    for (const key of Object.keys(COMPETITOR_PRICES)) expect(vars[key as keyof typeof vars], key).not.toMatch(/[$]|USD|دولار|⁦/);
  });
});

describe("compare copy", () => {
  const load = (locale: string) => JSON.parse(readFileSync(path.resolve(__dirname, `../../messages/marketing/compare.${locale}.json`), "utf8")) as Record<string, unknown>;

  it.each(["ar", "en"])("%s: writes no price as a literal, only tokens", (locale) => {
    const text = JSON.stringify(load(locale));
    // A number next to a currency, or a dollar sign: every price goes through COMPETITOR_PRICES or our own tokens.
    expect(text).not.toMatch(/[$€]\s?\d|\d[\d,.]*\s?(EGP|USD|SAR|جنيه|دولار|ريال)/);
  });

  it.each(["ar", "en"])("%s: uses only price tokens that exist", (locale) => {
    const tokens = JSON.stringify(load(locale)).match(/\{([a-zA-Z]+)\}/g) ?? [];
    const allowed = new Set([...PRICE_NAMES, ...Object.keys(COPY_VARS), "name", "date", "email", "n", "count"]);
    for (const token of tokens) expect(allowed.has(token.slice(1, -1) as never), token).toBe(true);
  });
});

describe("facts age at runtime", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const released = publishableCompetitors().filter((competitor) => competitor.publish);
  const readOn = (competitor: Competitor) => Date.parse(`${factsCheckedOn(competitor)}T00:00:00Z`);

  it("keeps a released comparison public up to MAX_FACT_AGE_DAYS after its oldest fact, then takes it out", () => {
    expect(released.length).toBeGreaterThan(0);
    for (const competitor of released) {
      const lastDay = readOn(competitor) + MAX_FACT_AGE_DAYS * DAY;
      expect(factsAreFresh(competitor, lastDay), competitor.id).toBe(true);
      expect(isComparePublic(competitor, true, lastDay), competitor.id).toBe(true);
      const stale = lastDay + DAY;
      expect(factsAreFresh(competitor, stale), competitor.id).toBe(false);
      expect(isComparePublic(competitor, true, stale), competitor.id).toBe(false);
      expect(publicCompetitors(true, COMPETITORS, stale).map((c) => c.id)).not.toContain(competitor.id);
    }
  });

  it("treats a missing or broken date as stale", () => {
    expect(factsAreFresh({ facts: {}, prices: [] })).toBe(false);
  });

  it("never publishes a hidden comparison, fresh or not", () => {
    for (const competitor of publishableCompetitors().filter((c) => !c.publish)) {
      expect(isComparePublic(competitor, true, readOn(competitor)), competitor.id).toBe(false);
    }
  });
});
