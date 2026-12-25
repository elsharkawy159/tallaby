/**
 * Kotshena (`kotshena`, the `digital-games` niche, first of the
 * `digital-products` industry): the Liquid template checks, the quality bar's
 * home order, its two bespoke sections (the card hero and the deck of cards to
 * turn over), and the promises a digital shop must not make.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../code/render-code.server";
import { contrastRatio } from "../../core/palette";
import { isLiquidSection } from "../_liquid";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { nicheTemplateFor, switchedNicheTemplates } from "../editions/niche-templates";
import { codeSettings, homeOf, localOf } from "../kit/home.test-lib";
import { composeSection, kitSections, type KitSection } from "../kit/index";
import { testThemeHome } from "../theme-home.test-lib";
import { CONTENT, DEMO } from "./demo";
import { KOTSHENA } from "./index";
import { deck, DECK_CARDS } from "./sections/deck";
import { cardHero } from "./sections/hero";
import { THEME } from "./theme";

const HOME = ["hero", "collections", "products", "deck", "products-category-carousel", "steps", "products-grid", "newsletter"];

// The deck is kept on apply: its category links are a list setting.
testLiquidTemplate(KOTSHENA, { homeEssentials: ["hero", "collections", "products", "deck", "products-category-carousel", "products-grid"] });
testThemeHome(KOTSHENA, { home: HOME });

const place = kitSections("t");
const count = (html: string, needle: string) => html.split(needle).length - 1;
const draw = (make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks?: { type: string; settings: Record<string, unknown> }[]) =>
  renderCodeHtml(place("x", make, settings, blocks as never).componentTree![0]!.children[0]!, storeContext(locale, "full"));
const card = (text: string, label = "") => ({ type: "card", settings: { text: { ar: text, en: text }, label: { ar: label, en: label } } });
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;

describe("kotshena serves the digital products industry", () => {
  it("is in the catalog and is its niche's template", () => {
    expect(getCodeTemplate("kotshena")).toBe(KOTSHENA);
    expect(KOTSHENA.category).toBe("digital-products");
    expect(nicheTemplateFor("digital-games")).toMatchObject({ template: "kotshena", status: "ready" });
    expect(switchedNicheTemplates("digital-products").map((row) => row.template)).toEqual(["kotshena"]);
  });

  it("shows a cover of any shape whole, on the card table", () => {
    expect(KOTSHENA.config().designSystem.spacing.productStage).toEqual({ ratio: "1:1", fit: "contain", background: THEME.colors.primary, padding: 0 });
  });

  it("keeps ink legible on the accent and on both card backs", () => {
    const { accent, foreground, secondary, primary } = THEME.colors;
    expect(contrastRatio(foreground, accent)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(foreground, secondary)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio("#ffffff", primary)).toBeGreaterThanOrEqual(7);
  });

  it("promises no shipping, cash on delivery, instant link, refund or rating", () => {
    expect(JSON.stringify(CONTENT)).not.toMatch(/شحن مجاني|فورًا بعد|خلال \d|ضمان|استرداد|free shipping|instantly|within \d|guarantee|refund/i);
    for (const product of DEMO.products) expect(product.rating, product.slug).toBeNull();
  });
});

describe.each([["hero", cardHero()], ["deck", deck()]] as const)("the %s section", (_name, make) => {
  it("composes within the limits, with CSS the scoper accepts, logical properties and no script", () => {
    expect(Buffer.byteLength(composeSection(make), "utf8")).toBeLessThan(40 * 1024);
    expect(drawCode(place("x", make).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(make.css).not.toMatch(LOGICAL);
    expect(make.markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    expect(make.css).toContain("prefers-reduced-motion: reduce");
  });
});

describe("the card hero", () => {
  it.each(["ar", "en"] as const)("deals the question card in %s", (locale) => {
    const html = draw(cardHero(), locale);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain(locale === "ar" ? "ما أجمل ذكرى بيننا؟" : "What is our best memory together?");
  });

  it("is copy alone when it has no question", () => {
    const html = draw(cardHero(), "en", { card_text: { ar: "", en: "" } });
    expect(html).toContain("kh--solo");
    expect(html).not.toContain("kh__fan");
  });
});

describe("the deck", () => {
  it("has the content's four cards on the home, face down", () => {
    const local = localOf("kotshena");
    const section = homeOf(KOTSHENA).find((s) => local(s) === "deck")!;
    expect(isLiquidSection(section)).toBe(true);
    expect(codeSettings(section)).toMatchObject({ tone: "accent", categories: { source: "all", limit: 3 } });
    const { blocks } = section.componentTree![0]!.children[0]!.props as { blocks: { type: string }[] };
    expect(blocks.map((b) => b.type)).toEqual(Array.from({ length: DECK_CARDS }, () => "card"));
  });

  it("turns each card with a native details, and skips a card with no text", () => {
    const html = draw(deck(), "en", {}, [card("One?", "Friends"), card(""), card("Two?")]);
    expect(count(html, "<details")).toBe(2);
    expect(count(html, "<summary")).toBe(2);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(count(html, "dk__label")).toBe(1);
    expect(html).toContain("Turn the card");
  });

  it("draws nothing without a card", () => {
    expect(draw(deck(), "ar", {}, [card("")])).not.toContain("<section");
  });
});
