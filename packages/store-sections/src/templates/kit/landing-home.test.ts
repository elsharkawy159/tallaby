/** The AI builder's one-product home (ROADMAP F-158h): what it may show on a live store no one edited. */
import { describe, expect, it } from "vitest";
import type { CodeNodeProps } from "../../code/code-node";
import { liquidTextSettings } from "../../agent/section-ops";
import { storeContext } from "../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../code/render-code.server";
import { validatePageContent, type SectionInstance } from "../../config";
import { collectCatalogQueries } from "../../core/registry";
import { normalizeShell } from "../../elements/shell";
import { storeSectionRegistry } from "../../render";
import { resolveDemoCatalog } from "../demo-catalog";
import { KHODRA } from "../khodra";
import { OFFER_COPY } from "../no-discounts";
import { TEMPLATE_STYLES } from "../traits";
import { landingHome, pinLandingProduct } from "./landing-home";

const props = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as CodeNodeProps;
const ids = (sections: readonly SectionInstance[]) => sections.map((section) => section.id);

/** A section as HTML on a demo store. */
function draw(section: SectionInstance, locale: "ar" | "en" = "en", patch: Record<string, unknown> = {}) {
  const ctx = storeContext(locale, "bare");
  ctx.catalog = resolveDemoCatalog(collectCatalogQueries([section], storeSectionRegistry, { codeSections: true }), KHODRA.demo, locale);
  for (const list of Object.values(ctx.catalog.products)) for (const product of list) Object.assign(product, patch);
  return renderCodeHtml(section.componentTree![0]!.children[0]!, ctx);
}

describe.each(TEMPLATE_STYLES.map((style) => [style] as const))("landing home, %s", (style) => {
  const home = landingHome(style);

  it("is a page the store can save, in the landing order, with one place to buy", () => {
    expect(ids(home)).toEqual(["landing-hero", "landing-benefits", "landing-buy", "landing-steps", "landing-faq", "landing-closing"]);
    expect(validatePageContent({ version: 1, sections: home }).success).toBe(true);
    expect(normalizeShell(home[2]!.style?.shell)?.anchor).toBe("buy");
  });

  it("sells the store's product with its own photo, and draws no picture of ours", () => {
    for (const locale of ["ar", "en"] as const) {
      const hero = draw(home[0]!, locale);
      expect(hero).toContain('data-tl-action="buy-now"');
      expect(hero.match(/<img/g)).toHaveLength(1);
      expect(draw(home[2]!, locale)).toContain('data-tl-action="buy-now"');
    }
    for (const section of home) expect(JSON.stringify(props(section).settings)).not.toMatch(/library-media|https?:/);
  });
});

it("holds no sample proof, offer or promise, and every text is in both languages", () => {
  for (const section of landingHome("bold")) {
    const { settings, blocks } = props(section);
    expect(section.id).not.toMatch(/review/);
    expect(JSON.stringify(settings.stars ?? "")).not.toMatch(/[1-9٠-٩★]/);
    for (const text of liquidTextSettings(section) ?? []) expect(Boolean(text.value.ar), `${section.id} ${text.key}`).toBe(Boolean(text.value.en));
    const copy = JSON.stringify([settings, blocks.map((block) => block.settings)]);
    expect(copy).not.toMatch(/فورًا|خلال \d|ضمان|مجان|الدفع عند الاستلام|instantly|guarantee|free|cash on delivery/i);
    expect(OFFER_COPY.test(copy)).toBe(false);
  }
});

it("draws nothing broken with no product or no photo yet", () => {
  const [hero, , buy] = landingHome("minimal");
  expect(draw(hero!, "en", { image: null, images: [] })).not.toContain("<img");
  const empty = storeContext("en", "bare");
  empty.catalog = { ...empty.catalog, products: {} };
  for (const section of [hero!, buy!]) expect(renderCodeHtml(section.componentTree![0]!.children[0]!, empty)).not.toContain("data-tl-action");
});

it("pins the built product in the hero and the buy panel only", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const home = landingHome("warm");
  const pinned = pinLandingProduct(home, id)!;
  expect(pinned.filter((section) => JSON.stringify(section).includes(id)).map((section) => section.id)).toEqual(["landing-hero", "landing-buy"]);
  expect(validatePageContent({ version: 1, sections: pinned }).success).toBe(true);
  expect(Object.values(collectCatalogQueries([pinned[0]!], storeSectionRegistry, { codeSections: true }))).toMatchObject([{ source: "selected", productIds: [id] }]);
  // The home it was given is left as it was, and another theme's home isn't touched.
  expect(JSON.stringify(home)).not.toContain(id);
  expect(pinLandingProduct([home[1]!], id)).toBeNull();
});
