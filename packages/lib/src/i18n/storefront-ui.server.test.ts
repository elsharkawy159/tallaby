import { beforeEach, describe, expect, it, vi } from "vitest";

/** Each awaited query takes the next result (rows, or an error to throw). */
const results = vi.hoisted(() => ({ queue: [] as unknown[], queries: 0 }));

vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>();
  const builder = (): Record<string, unknown> => {
    const self: Record<string, unknown> = {};
    for (const method of ["from", "where", "limit", "orderBy"]) self[method] = () => self;
    self.then = (resolve: (rows: unknown) => unknown, reject: (error: unknown) => unknown) => {
      results.queries += 1;
      const next = results.queue.shift() ?? [];
      return next instanceof Error ? Promise.reject(next).then(resolve, reject) : Promise.resolve(next).then(resolve, reject);
    };
    return self;
  };
  return { ...actual, db: { select: () => builder() } };
});

vi.mock("@workspace/cache", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/cache")>();
  return {
    ...actual,
    createCachedQuery:
      <A extends readonly unknown[], R>(cfg: { query: (...args: A) => Promise<R> }) =>
      (...args: A) =>
        cfg.query(...args),
  };
});

const { loadStorefrontUiWords, readyStorefrontUiLanguages } = await import("./storefront-ui.server");

const missingTable = () => Object.assign(new Error("relation does not exist"), { cause: { code: "42P01" } });

beforeEach(() => {
  results.queue = [];
  results.queries = 0;
});

describe("loadStorefrontUiWords", () => {
  it("reads nothing for ar, en or a code outside the registry (English stays)", async () => {
    expect(await loadStorefrontUiWords("ar")).toEqual({});
    expect(await loadStorefrontUiWords("en")).toEqual({});
    expect(await loadStorefrontUiWords("xx")).toEqual({});
    expect(results.queries).toBe(0);
  });

  it("is empty for a language that isn't ready", async () => {
    results.queue = [[]];
    expect(await loadStorefrontUiWords("fr")).toEqual({});
    expect(results.queries).toBe(1);
  });

  it("returns the flat words of a ready language", async () => {
    results.queue = [[{ locale: "fr" }], [{ key: "msg.cart.shoppingCart", value: "Panier" }, { key: "section.navCart", value: "Panier" }]];
    expect(await loadStorefrontUiWords("fr")).toEqual({ "msg.cart.shoppingCart": "Panier", "section.navCart": "Panier" });
  });

  it("is empty before 0210 and throws on any other error", async () => {
    results.queue = [missingTable()];
    expect(await loadStorefrontUiWords("fr")).toEqual({});
    results.queue = [new Error("db down")];
    await expect(loadStorefrontUiWords("fr")).rejects.toThrow("db down");
  });
});

describe("readyStorefrontUiLanguages", () => {
  it("lists ready registry languages, never ar/en or unknown codes", async () => {
    results.queue = [[{ locale: "de" }, { locale: "fr" }, { locale: "ar" }, { locale: "zz" }]];
    expect(await readyStorefrontUiLanguages()).toEqual(["de", "fr"]);
  });

  it("is empty before 0210", async () => {
    results.queue = [missingTable()];
    expect(await readyStorefrontUiLanguages()).toEqual([]);
  });
});
