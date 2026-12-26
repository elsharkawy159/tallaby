import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ar from "@/messages/marketing/home.ar.json";
import en from "@/messages/marketing/home.en.json";
import { type DirectoryStore, selectTopStores } from "@/lib/marketing/store-directory.lib";
import { TopStoresGrid } from "./top-stores-grid";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/marketing/site/reveal.client", () => ({ Reveal: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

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

describe("TopStoresGrid", () => {
  it("renders hero, logo and link per card, in both languages", () => {
    const stores = selectTopStores([store("Alpha"), store("Beta"), store("Gamma")]);
    for (const [locale, m] of [["en", en], ["ar", ar]] as const) {
      const { kicker, title, body, visit } = m.home.topStores;
      const html = renderToStaticMarkup(<TopStoresGrid stores={stores} labels={{ kicker, title, body, visit }} locale={locale} />);
      expect(html).toContain('href="https://alpha.tallaby.com"');
      expect(html).toContain("Alpha-hero.jpg");
      expect(html).toContain('alt="Alpha"');
      expect(html).not.toContain('href="/stores"');
    }
  });

  it("renders nothing without stores", () => {
    expect(renderToStaticMarkup(<TopStoresGrid stores={[]} labels={{ kicker: "", title: "", body: "", visit: "" }} locale="en" />)).toBe("");
  });
});
