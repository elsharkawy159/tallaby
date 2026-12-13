import { beforeEach, describe, expect, it, vi } from "vitest";
import { STOREFRONT_UI_FEATURE, uiRefId, uiSourceHash, uiSourceSetHash } from "./storefront-ui-fill.lib";
import { runStorefrontUiFill, storefrontUiSource, type UiFillRepo, type UiTranslateGenerate } from "./storefront-ui-fill.server";

type LanguageRow = {
  locale: string;
  status: "pending" | "running" | "ready" | "failed";
  attempts: number;
  sourceSetHash: string | null;
  keyCount: number;
  requestedBySellerId: string | null;
  lastError: string | null;
};

/** The repo against plain objects, with the claim's rules (minus the 15-minute stale case). */
function memoryRepo(rows: LanguageRow[]) {
  const words = new Map<string, Map<string, { value: string; sourceHash: string; origin: string }>>();
  const table = (locale: string) => {
    if (!words.has(locale)) words.set(locale, new Map());
    return words.get(locale)!;
  };
  const repo: UiFillRepo = {
    async claim(setHash, locale) {
      const row = rows.find(
        (r) =>
          (!locale || r.locale === locale) &&
          r.attempts < 6 &&
          (r.status === "pending" || r.status === "failed" || (r.status === "ready" && r.sourceSetHash !== setHash)),
      );
      if (!row) return null;
      row.status = "running";
      row.attempts += 1;
      return { locale: row.locale, requestedBySellerId: row.requestedBySellerId };
    },
    async fallbackSeller() {
      return null;
    },
    async existing(locale) {
      return new Map([...table(locale)].map(([key, row]) => [key, { sourceHash: row.sourceHash, origin: row.origin }]));
    },
    async upsert(locale, list) {
      for (const row of list) {
        const current = table(locale).get(row.key);
        if (current && current.origin !== "ai") continue;
        table(locale).set(row.key, { value: row.value, sourceHash: row.sourceHash, origin: "ai" });
      }
    },
    async markReady(locale, keyCount, setHash) {
      Object.assign(rows.find((r) => r.locale === locale)!, { status: "ready", keyCount, sourceSetHash: setHash, attempts: 0, lastError: null });
    },
    async release(locale) {
      const row = rows.find((r) => r.locale === locale)!;
      if (row.status === "running") Object.assign(row, { status: "pending", attempts: Math.max(0, row.attempts - 1) });
    },
    async markFailed(locale, lastError) {
      Object.assign(rows.find((r) => r.locale === locale)!, { status: "failed", lastError });
    },
  };
  return { repo, words, table };
}

const pending = (locale = "fr", sellerId: string | null = "seller-1"): LanguageRow => ({
  locale,
  status: "pending",
  attempts: 0,
  sourceSetHash: null,
  keyCount: 0,
  requestedBySellerId: sellerId,
  lastError: null,
});

/** A fake model: "FR:" + the English text, or what `override` returns for a text. */
function fakeModel(override: (text: string, call: number) => string | undefined = () => undefined) {
  const sentTexts: string[][] = [];
  const calls: Parameters<UiTranslateGenerate>[0][] = [];
  const generate = vi.fn<UiTranslateGenerate>(async (options) => {
    calls.push(options);
    const lines = options.content[0]!.text.split("\n").filter((line) => line.startsWith("{"));
    const items = lines.map((line) => JSON.parse(line) as { id: string; key: string; text: string });
    sentTexts.push(items.map((item) => item.key));
    const object: Record<string, string> = {};
    for (const item of items) object[item.id] = override(item.text, calls.length) ?? `FR:${item.text}`;
    return { object };
  });
  return { generate, sentTexts, calls };
}

const SOURCE = { "msg.cart.title": "Cart", "msg.cart.count": "{count} items", "section.navCart": "Cart" };

let rows: LanguageRow[];
beforeEach(() => {
  rows = [pending()];
});

describe("runStorefrontUiFill", () => {
  it("translates every string, stores them and marks the language ready", async () => {
    const { repo, table } = memoryRepo(rows);
    const { generate, calls } = fakeModel();
    const invalidate = vi.fn(async () => {});
    const summary = await runStorefrontUiFill({ budgetMs: 250_000, generate, repo, source: SOURCE, invalidate });
    expect(summary).toEqual({ status: "ready", locale: "fr", sent: 3, written: 3, skipped: 0, calls: 1 });
    expect(table("fr").get("msg.cart.count")).toEqual({ value: "FR:{count} items", sourceHash: uiSourceHash("{count} items"), origin: "ai" });
    expect(rows[0]).toMatchObject({ status: "ready", keyCount: 3, sourceSetHash: uiSourceSetHash(SOURCE), attempts: 0 });
    expect(invalidate).toHaveBeenCalledWith("fr");
    expect(calls[0]).toMatchObject({
      feature: STOREFRONT_UI_FEATURE,
      sellerId: "seller-1",
      refId: uiRefId("fr"),
      tier: "fast",
      thinkingLevel: "minimal",
    });
    expect(calls[0]!.content[0]!.text).toContain("Target language: French (fr).");
  });

  it("a second run sends nothing", async () => {
    const { repo } = memoryRepo(rows);
    const { generate } = fakeModel();
    await runStorefrontUiFill({ budgetMs: 250_000, generate, repo, source: SOURCE });
    const again = await runStorefrontUiFill({ budgetMs: 250_000, generate, repo, source: SOURCE });
    expect(again).toEqual({ status: "idle", sent: 0, written: 0, skipped: 0, calls: 0 });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("after a source change, sends only the new and changed strings", async () => {
    const { repo, table } = memoryRepo(rows);
    const first = fakeModel();
    await runStorefrontUiFill({ budgetMs: 250_000, generate: first.generate, repo, source: SOURCE });
    // Admin fixed one word; Admin's words are never sent or overwritten.
    table("fr").set("section.navCart", { value: "Panier", sourceHash: "old", origin: "admin" });

    const next = { ...SOURCE, "msg.cart.title": "Your cart", "msg.cart.empty": "Empty" };
    const second = fakeModel();
    const summary = await runStorefrontUiFill({ budgetMs: 250_000, generate: second.generate, repo, source: next });
    expect(second.sentTexts).toEqual([["msg.cart.empty", "msg.cart.title"]]);
    expect(summary).toMatchObject({ status: "ready", written: 2 });
    expect(rows[0]).toMatchObject({ keyCount: 4, sourceSetHash: uiSourceSetHash(next) });
    expect(table("fr").get("section.navCart")?.value).toBe("Panier");
  });

  it("retries a broken placeholder once on its own, then skips it so it stays English", async () => {
    const { repo, table } = memoryRepo(rows);
    const { generate, sentTexts } = fakeModel((text) => (text === "{count} items" ? "{nombre} articles" : undefined));
    const summary = await runStorefrontUiFill({ budgetMs: 250_000, generate, repo, source: SOURCE });
    expect(sentTexts).toEqual([["msg.cart.count", "msg.cart.title", "section.navCart"], ["msg.cart.count"]]);
    expect(summary).toMatchObject({ status: "ready", written: 2, skipped: 1, calls: 2 });
    expect(table("fr").has("msg.cart.count")).toBe(false);
    expect(rows[0]).toMatchObject({ status: "ready", keyCount: 2 });
  });

  it("keeps a fixed answer from the retry", async () => {
    const { repo, table } = memoryRepo(rows);
    const { generate } = fakeModel((text, call) => (text === "{count} items" && call === 1 ? "articles" : undefined));
    const summary = await runStorefrontUiFill({ budgetMs: 250_000, generate, repo, source: SOURCE });
    expect(summary).toMatchObject({ written: 3, skipped: 0, calls: 2 });
    expect(table("fr").get("msg.cart.count")?.value).toBe("FR:{count} items");
  });

  it("stops between batches when out of time and gives the row back as pending", async () => {
    const { repo, table } = memoryRepo(rows);
    const big = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`msg.k${String(i).padStart(3, "0")}`, `Text ${i}`]));
    let clock = 0;
    const { generate } = fakeModel();
    generate.mockImplementation(async (options) => {
      clock += 100_000;
      const lines = options.content[0]!.text.split("\n").filter((line) => line.startsWith("{"));
      return { object: Object.fromEntries(lines.map((line) => JSON.parse(line) as { id: string; text: string }).map((i) => [i.id, `FR ${i.text}`])) };
    });
    const summary = await runStorefrontUiFill({ budgetMs: 110_000, generate, repo, source: big, now: () => clock });
    expect(summary).toMatchObject({ status: "paused", written: 120, calls: 1 });
    expect(rows[0]).toMatchObject({ status: "pending", attempts: 0 });

    // The next run continues where this one stopped.
    clock = 0;
    const rest = await runStorefrontUiFill({ budgetMs: 1_000_000, generate, repo, source: big, now: () => clock });
    expect(rest).toMatchObject({ status: "ready", written: 130 });
    expect(table("fr").size).toBe(250);
  });

  it("fails the run after a model error and its retry, and records a short error", async () => {
    const { repo } = memoryRepo(rows);
    const generate = vi.fn<UiTranslateGenerate>(async () => {
      throw new Error("provider down");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const summary = await runStorefrontUiFill({ budgetMs: 250_000, generate, repo, source: SOURCE });
    expect(summary).toMatchObject({ status: "failed", locale: "fr", calls: 2 });
    expect(rows[0]).toMatchObject({ status: "failed", attempts: 1, lastError: "Error: provider down" });
  });

  it("fails without a seller to log the cost under, and calls no model", async () => {
    rows = [pending("fr", null)];
    const { repo } = memoryRepo(rows);
    const { generate } = fakeModel();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await runStorefrontUiFill({ budgetMs: 250_000, generate, repo, source: SOURCE })).toMatchObject({ status: "failed" });
    expect(generate).not.toHaveBeenCalled();
  });

  it("answers migration_missing before 0210", async () => {
    const { repo } = memoryRepo(rows);
    repo.claim = async () => {
      throw Object.assign(new Error("relation does not exist"), { cause: { code: "42P01" } });
    };
    expect(await runStorefrontUiFill({ budgetMs: 250_000, generate: fakeModel().generate, repo, source: SOURCE })).toMatchObject({
      status: "migration_missing",
    });
  });

  it("the real source holds the store-host messages and the section words", () => {
    const source = storefrontUiSource();
    expect(source["msg.cart.shoppingCart"]).toBe("Shopping Cart");
    expect(source["section.navCart"]).toBe("Cart");
    expect(Object.keys(source).some((key) => key.startsWith("liquid."))).toBe(true);
  });
});
