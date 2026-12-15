import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sectionInstanceSchema } from "../config/schema";
import type { RenderContext } from "../core/types";
import type { NodeTemplate } from "../elements/tree";
import { SectionRenderer } from "../render/render";
import { storeSectionRegistry } from "../sections";
import { DESIGNS, STOCK_INDUSTRIES, createTreeBuilder, instantiateDesign } from ".";
import { instantiateTemplate } from "./builder";
import { PHOTO_SLOT_RE, designSlotTree, photoSlot, resolvePhotoSlot, resolvePhotoSlots } from "./photo-slots";
import { stockPhoto } from "./stock-photos";

const INDUSTRIES = [...STOCK_INDUSTRIES, undefined];
const json = (value: unknown) => JSON.stringify(value);

// Pexels photos once in the stock sets that show a person (a face, a body, hands or feet) or a mannequin. A
// section's default photos never show people (store-templates skill), whatever the store's industry (2026-12-15).
const PEOPLE_PHOTO_IDS = [
  6567651, 6919423, 11952304, 6567204, 9212993, 25361524, 6833756, 8311880, 5236997, 12700583, 7778906, 8387127, 2680272, 1343522, 5560288, 7857501, 4901935,
  8117154, 27954772, 4792720, 5650531, 4482931, 10873814, 6159660, 10221846, 14490634, 39200939, 18436011, 8900035, 7677886, 34587985, 111159, 6974751, 5275834,
  32950999, 19916130, 3661452, 32950998, 39485366, 25596879, 3838705, 19146676, 40006615, 17979564, 7509916, 1697570, 8762862, 6001451, 11124936, 4866043, 14797864,
  8436608, 16903641, 14253964, 34930123, 38333259, 5264088, 34442582, 17029940, 19477337, 39934744, 27837173, 20362433, 4898085, 6334697, 35996127,
];

describe("stock photos", () => {
  it("no industry set holds a photo of people", () => {
    for (const industry of INDUSTRIES) {
      for (let i = 0; i < 10; i++) {
        const id = Number(/\/photos\/(\d+)\//.exec(stockPhoto(industry, i))?.[1]);
        expect(id, `${industry ?? "general"} #${i}`).toBeGreaterThan(0);
        expect(PEOPLE_PHOTO_IDS, `${industry ?? "general"} #${i}`).not.toContain(id);
      }
    }
  });
});

describe("photo slots", () => {
  it("formats and matches slots", () => {
    expect(photoSlot("photo", 3)).toBe("stock:photo:3");
    expect(photoSlot("person", 0)).toBe("stock:person:0");
    expect(PHOTO_SLOT_RE.test("stock:photo:3")).toBe(true);
    expect(PHOTO_SLOT_RE.test("stock:other:3")).toBe(false);
    expect(PHOTO_SLOT_RE.test("stock:photo:3x")).toBe(false);
  });

  it("leaves a non-slot src alone", () => {
    expect(resolvePhotoSlot("https://a/b.jpg")).toBe("https://a/b.jpg");
    expect(resolvePhotoSlot("stock:photo:2", "fashion")).toBe(stockPhoto("fashion", 2));
  });

  it("resolving a slot tree equals the direct tree, for every design and industry", () => {
    for (const d of DESIGNS) {
      const slots = designSlotTree(d);
      for (const industry of INDUSTRIES) {
        const resolved = resolvePhotoSlots(slots, industry);
        expect(resolved, `${d.id} ${industry}`).toEqual(d.tree(createTreeBuilder(industry)));
        expect(json(resolved)).not.toMatch(/"stock:/);
      }
    }
  }, 60_000);

  it("instantiateTemplate matches instantiateDesign for every design, industry and locale", () => {
    for (const d of DESIGNS) {
      const slots = designSlotTree(d);
      for (const industry of INDUSTRIES) {
        for (const defaultLocale of ["ar", "en"] as const) {
          const viaTemplate = { ...instantiateTemplate(slots, { id: "x", industry, defaultLocale, scrollEffect: d.scrollEffect }), source: `${d.id}@${d.version}` };
          expect(viaTemplate, `${d.id} ${industry} ${defaultLocale}`).toEqual(instantiateDesign(d, { id: "x", industry, defaultLocale }));
        }
      }
    }
  }, 120_000);

  it("keepSlots keeps the placeholders", () => {
    const d = DESIGNS.find((x) => json(designSlotTree(x)).includes('"stock:'))!;
    const instance = instantiateTemplate(designSlotTree(d), { id: "x", industry: "fashion", keepSlots: true });
    expect(json(instance)).toMatch(/"stock:/);
    expect(instance.source).toBeUndefined();
    expect(sectionInstanceSchema.safeParse(instance).success).toBe(true);
  });

  it("the image renderer resolves a slot with the context industry, never emitting stock:", () => {
    const tree: NodeTemplate = { type: "section", props: {}, children: [{ type: "image", props: { src: photoSlot("photo", 1), alt: "x" }, children: [] }] };
    const instance = instantiateTemplate(tree, { id: "s", keepSlots: true });
    const ctx = {
      mode: "edit",
      locale: "ar",
      dir: "rtl",
      store: { name: "m", url: "https://x.tallaby.com" },
      pages: [],
      catalog: { products: {}, categories: [] },
      Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
      imageUrl: (src: string | null | undefined) => src ?? null,
      formatPrice: (n: number) => String(n),
      industry: "fashion",
    } as RenderContext;
    const html = (c: RenderContext) => renderToStaticMarkup(<SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={c} />);
    expect(html(ctx)).toContain(stockPhoto("fashion", 1).replace(/&/g, "&amp;"));
    const noIndustry = html({ ...ctx, industry: undefined });
    expect(noIndustry).toContain(stockPhoto(undefined, 1).replace(/&/g, "&amp;"));
    expect(noIndustry).not.toContain("stock:");
  });
});
