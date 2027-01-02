import { describe, expect, it } from "vitest";
import { type DirectoryStore, selectTopStores } from "./store-directory.lib";

const store = (name: string, over: Partial<DirectoryStore> = {}): DirectoryStore => ({
  name,
  url: `https://${name.toLowerCase()}.tallaby.com`,
  logoUrl: `https://cdn.example/${name}.png`,
  industry: null,
  productCount: 20,
  heroImageUrl: `https://cdn.example/${name}-hero.jpg`,
  activated: true,
  orderCount: 0,
  ...over,
});

describe("selectTopStores", () => {
  it("hides below the minimum and skips stores without a hero image or enough products", () => {
    expect(selectTopStores([store("A"), store("B")])).toEqual([]);
    const picked = selectTopStores([store("A"), store("B"), store("C"), store("D", { heroImageUrl: null }), store("E", { productCount: 2 })]);
    expect(picked.map((s) => s.name)).toEqual(["A", "B", "C"]);
  });

  it("shows only activated stores, most orders first", () => {
    const picked = selectTopStores([
      store("Few", { orderCount: 2 }),
      store("Top", { orderCount: 90 }),
      store("Unpaid", { activated: false, orderCount: 500 }),
      store("Mid", { orderCount: 30 }),
    ]);
    expect(picked.map((s) => s.name)).toEqual(["Top", "Mid", "Few"]);
  });

  it("puts own-upload heroes first among equal orders, caps at six", () => {
    const own = "https://x.supabase.co/storage/v1/object/public/sellers/h.jpg";
    const many = ["A", "B", "C", "D", "E", "F", "G"].map((n) => store(n));
    const picked = selectTopStores([...many, store("Own", { heroImageUrl: own, productCount: 5 })]);
    expect(picked).toHaveLength(6);
    expect(picked[0]!.name).toBe("Own");
  });
});
