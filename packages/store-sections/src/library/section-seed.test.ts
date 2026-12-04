import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESIGNS } from "../designs";
import { TEMPLATE_OWN_DESIGNS } from "../templates/catalog";
import { FROZEN_SEEDS, migrationSha256 } from "../templates/frozen-seeds.test-utils";
import { librarySectionsSeedSql, newLibrarySectionsSeedSql, seededSectionKeys } from "./section-seed";

const MIGRATION = "0086_library_sections.sql";
const MIGRATIONS = join(__dirname, "../../../db/migrations");

describe("library sections seed", () => {
  const seed = librarySectionsSeedSql(DESIGNS);

  it("has one insert-only statement per design", () => {
    expect(seed.split("ON CONFLICT (key) DO NOTHING;").length - 1).toBe(DESIGNS.length);
    expect(seed).not.toMatch(/DO UPDATE/i);
    expect(seed).not.toMatch(/\b(UPDATE|DELETE|DROP|TRUNCATE)\b/);
    expect(seededSectionKeys([seed])).toEqual(new Set(DESIGNS.map((design) => design.id)));
  });

  it("is deterministic", () => {
    expect(librarySectionsSeedSql(DESIGNS)).toBe(seed);
  });

  // frozen: applied on staging and production 2026-10-20; DB is the master copy.
  // Designs added later are seeded by a new `section:sql --new-only` migration.
  it("0086 is frozen as applied", () => {
    expect(migrationSha256(MIGRATION)).toBe(FROZEN_SEEDS[MIGRATION]);
  });

  it("--new-only emits only designs no migration seeds yet, with their sort order", () => {
    const [first, second, third] = DESIGNS;
    const sql = newLibrarySectionsSeedSql([first!, second!, third!], new Set([first!.id, third!.id]));
    expect(seededSectionKeys([sql])).toEqual(new Set([second!.id]));
    expect(sql).toMatch(/\n  10\n\)\nON CONFLICT \(key\) DO NOTHING;\n$/);
    expect(newLibrarySectionsSeedSql(DESIGNS, new Set(DESIGNS.map((design) => design.id)))).toBe("");
  });

  it("writes hidden rows from a given sort order", () => {
    const [first, second] = DESIGNS;
    const sql = newLibrarySectionsSeedSql([first!, second!], new Set([first!.id]), { hidden: true, sortFrom: 10_000 });
    expect(sql).toContain("sort_order, is_hidden)");
    expect(sql).toMatch(/\n  10010,\n  true\n\)\nON CONFLICT \(key\) DO NOTHING;\n$/);
  });

  it("parses quoted keys", () => {
    expect(seededSectionKeys(["INSERT INTO library_sections (key, tree)\nVALUES (\n  'it''s', '{}'::jsonb\n)"])).toEqual(new Set(["it's"]));
  });

  // 0109 dropped `library_sections` (templates and sections are code-only, CLAUDE.md rule 17), so
  // designs added after it ship with a deploy and have no seed migration.
  const CODE_ONLY = new Set([
    ...["hero-fullbleed", "categories-showcase", "promo-banner-fullbleed", "about-fullbleed"],
    // Claude Design premium section set (2026-10-27).
    ...["header-centered-ticker", "header-inline", "hero-split", "hero-thumbs", "hero-banner", "categories-photo-tiles", "categories-circles", "categories-captioned", "products-tabs-grid", "products-carousel", "products-spotlight", "products-minimal", "products-boxed", "products-campaign", "products-deal", "promo-campaign-tiles", "promo-marquee", "promo-countdown", "features-trust-band", "about-split-story", "about-before-after", "about-shop-look", "gallery-social-strip", "testimonials-carousel", "testimonials-photo-cards", "testimonials-quote", "testimonials-summary", "newsletter-banner", "newsletter-strip", "newsletter-offer", "text-brand-statement", "footer-columns-signup", "footer-centered-light"],
    // Template gap sections (2026-10-28).
    ...["hero-video", "products-category-carousel", "header-topbar"],
    // WoodMart Accessories look, Wasla template (2026-10-29).
    ...["header-icons", "hero-carousel-panel", "categories-panels", "categories-counts", "products-category-tabs", "products-centered-row", "features-columns", "footer-dark-bar"],
    // Void Fashion look, Vella template (2026-10-30).
    ...["header-announcement-strip", "categories-portrait-labels", "text-big-marquee"],
    // Cross-sell offers element (F-32d, 2026-11-04).
    ...["product-cross-sell"],
    // Motion v2 (F-88, 2026-11-11): the sticky steps design. Classic v8's home page (F-89): its eight library designs.
    ...["image-text-steps", "tallaby-classic-hero-carousel", "tallaby-classic-categories-photo-tiles", "tallaby-classic-best-sellers", "tallaby-classic-about-two-tone", "tallaby-classic-new-arrivals", "tallaby-classic-features-icon-cards", "tallaby-classic-faq-side", "tallaby-classic-newsletter-big"],
    // Look-first pilot L5 (F-89, 2026-11-11): photo dots.
    ...["about-product-anatomy", "gallery-shop-look"],
    // Look-first pilot L7 (F-89, 2026-11-11): the two-tone editorial banner.
    ...["about-two-tone"],
    // Classic v9's home (2026-11-25): the category carousel.
    ...["tallaby-classic-products-category-carousel"],
    // Classic v10 (F-129, 2026-12-04): the short About text.
    ...["tallaby-about-text"],
  ]);

  it("every design from before 0109 was seeded by some migration", () => {
    const sql = readdirSync(MIGRATIONS)
      .filter((name) => name.endsWith(".sql"))
      .map((name) => readFileSync(join(MIGRATIONS, name), "utf8"));
    const seeded = seededSectionKeys(sql);
    expect(
      [...DESIGNS, ...TEMPLATE_OWN_DESIGNS].filter((design) => !seeded.has(design.id) && !CODE_ONLY.has(design.id)).map((design) => design.id),
    ).toEqual([]);
  }, 60_000);

  it("0105 seeds the Classic designs (and the since-removed Atelier's) hidden, with named trees", () => {
    const sql = readFileSync(join(MIGRATIONS, "0105_template_library_sections.sql"), "utf8").replace(/\r\n/g, "\n");
    const keys = seededSectionKeys([sql]);
    for (const design of TEMPLATE_OWN_DESIGNS) if (!CODE_ONLY.has(design.id)) expect(keys.has(design.id), design.id).toBe(true);
    expect(sql.split("ON CONFLICT (key) DO NOTHING;").length - 1).toBe(keys.size);
    expect(sql.match(/,\n  true\n\)\nON CONFLICT/g)?.length).toBe(keys.size);
    expect(sql).toContain('"field":"section"');
    expect(sql.replace(/^--.*$/gm, "")).not.toMatch(/\b(UPDATE|DELETE|DROP|TRUNCATE)\b/);
  });
});
