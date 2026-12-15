import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import type { SiteConfig } from "../../../config/schema";
import { prepareTemplateForStore, templateFormNeeds } from "../../prepare";
import { composeSection, kitSections, type KitSection } from "../index";
import { aboutPage } from "./about-page";
import { contactPage } from "./contact-page";
import { faqPage } from "./faq-page";

const place = kitSections("t");
const BOTH = ["ar", "en"] as const;
// The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
const kb = (make: KitSection) => Buffer.byteLength(composeSection(make, { sectionStyle: false }), "utf8") / 1024;
const LONG_AR = "كيف أتتبع طلبي بعد أن أكمل عملية الشراء وهل يمكنني تغيير العنوان بعد تأكيد الطلب مع شركة الشحن في أي وقت";

type Block = { type: string; settings: Record<string, unknown> };

/** Draws a page section with the seller's settings and blocks, as the settings panel would save them (platform elements drawn). */
function draw(make: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: Block[] = [], store: "full" | "bare" = "full") {
  const props = place("x", make).componentTree![0]!.children[0]!.props as { settings: Record<string, unknown>; blocks: unknown[] };
  Object.assign(props.settings, settings);
  props.blocks = blocks.map((block, i) => ({ id: `b${i}`, ...block }));
  return drawCode(props as never, storeContext(locale, store)).html;
}

const qa = (question: string, answer: string): Block => ({ type: "question", settings: { question, answer } });
const value = (title: string, text: string): Block => ({ type: "value", settings: { title, text } });
const stat = (figure: string, label: string): Block => ({ type: "stat", settings: { figure, label } });
const EMPTY_ALL = { heading: "", line: "", text: "", image: "" };

describe.each([
  ["about", aboutPage],
  ["contact", contactPage],
  ["faq", faqPage],
] as const)("%s page: shared rules", (_name, make) => {
  it("is well under 24 KB composed", () => expect(kb(make())).toBeLessThan(24));

  it("uses logical properties, no uppercase and no letter-spacing", () => {
    const { css } = make();
    expect(css).not.toMatch(/(margin|padding|border)-(left|right)|(?<![-\w])(left|right)\s*:|text-align\s*:\s*(left|right)|text-transform|letter-spacing/);
  });

  it("has bilingual labels and defaults in its schema", () => {
    const { schema } = make();
    expect(typeof schema.name).toBe("object");
    for (const setting of schema.settings as { label: unknown; default?: unknown }[]) {
      expect(setting.label).toMatchObject({ ar: expect.any(String), en: expect.any(String) });
      if (typeof setting.default === "object" && setting.default !== null && "ar" in setting.default) expect(setting.default).toHaveProperty("en");
    }
  });

  it("honours reduced motion by having no animation", () => expect(make().css).not.toMatch(/animation|@keyframes/));
});

describe("aboutPage", () => {
  const BLOCKS = [value("Made by hand", "Every piece is finished in our workshop."), stat("12", "Years of craft")];

  it.each(BOTH)("draws one h1, the story paragraphs and an optional photo in %s", (locale) => {
    const html = draw(aboutPage(), locale, { heading: "About us", line: "Who we are", text: "First paragraph.\nSecond paragraph.", image: "/photo.jpg", image_alt: "Our shop" });
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("About us");
    expect(html).toContain("Who we are");
    expect(html).toContain("<p>First paragraph.</p>");
    expect(html).toContain("<p>Second paragraph.</p>");
    expect(html).toContain('alt="Our shop"');
  });

  it.each(BOTH)("shows its defaults when nothing is set in %s", (locale) => {
    const html = draw(aboutPage(), locale);
    expect(html).toContain("<h1");
    expect(html).toContain(locale === "ar" ? "من نحن" : "About us");
    expect(html).not.toContain("<img");
  });

  it("draws values and stats blocks, and skips empty ones", () => {
    const html = draw(aboutPage(), "en", {}, [...BLOCKS, value("", ""), stat("", ""), stat("5", "")]);
    expect(html).toContain("Made by hand");
    expect(html).toContain("Every piece is finished in our workshop.");
    expect(html).toContain("Years of craft");
    expect(html.match(/class="ab__value"/g)).toHaveLength(1);
    expect(html.match(/class="ab__stat"/g)).toHaveLength(2);
    expect(html).not.toMatch(/<(dt|dd|h3|p)[^>]*><\/(dt|dd|h3|p)>/);
  });

  it("hides every cleared part, with no stray markup", () => {
    const bare = draw(aboutPage(), "en", EMPTY_ALL, [], "bare");
    expect(bare.trim()).toBe("");
    const onlyText = draw(aboutPage(), "en", { ...EMPTY_ALL, text: "Just words." });
    expect(onlyText).toContain("<p>Just words.</p>");
    expect(onlyText).not.toContain("<h1");
    expect(onlyText).not.toContain("<img");
    expect(onlyText).not.toContain("ab__values");
    expect(onlyText).not.toContain("ab__stats");
  });

  it("draws a very long Arabic heading and text without a fixed width", () => {
    const html = draw(aboutPage(), "ar", { heading: LONG_AR, text: LONG_AR });
    expect(html).toContain(LONG_AR);
    expect(aboutPage().css).toContain("overflow-wrap");
  });
});

describe("contactPage", () => {
  it.each(BOTH)("draws the details of the store and the form in %s", (locale) => {
    const html = draw(contactPage(), locale, { form: "form-1" });
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("<form");
    expect(html).toContain('data-node-type="storeForm"');
    expect(html).toMatch(/href="(tel|mailto):/);
  });

  it("hides the form without a usable one, and keeps the details", () => {
    for (const form of [undefined, "contact", "someone-elses"]) {
      const html = draw(contactPage(), "en", form ? { form } : {});
      expect(html).not.toContain("<form");
      expect(html).not.toContain("ct__form");
      expect(html).toMatch(/href="(tel|mailto):/);
    }
  });

  it("hides the details of a store that has none, and the whole page when nothing is left", () => {
    const noDetails = draw(contactPage(), "en", { form: "form-1" }, [], "bare");
    expect(noDetails).toContain("<form");
    expect(noDetails).not.toContain("ct__details");
    expect(noDetails).not.toMatch(/href="(tel|mailto):/);
    expect(draw(contactPage(), "en", EMPTY_ALL, [], "bare").trim()).toBe("");
  });

  it("drops a cleared heading, line and hours", () => {
    const html = draw(contactPage(), "en", { form: "form-1", heading: "", line: "", hours: "" });
    expect(html).not.toContain("<h1");
    expect(html).not.toContain("ct__line");
    expect(html).not.toContain("ct__hours");
    expect(draw(contactPage(), "en", { hours: "Sat to Thu, 10 to 6" })).toContain("Sat to Thu, 10 to 6");
  });

  const config = (settings: Record<string, string>) => {
    const instance = place("contact", contactPage(), settings);
    return { header: null, footer: null, pages: [{ content: { sections: [instance] } }] } as unknown as SiteConfig;
  };

  it("asks for the store's contact form, and gets it bound by prepareTemplateForStore", () => {
    const site = config({ form: "contact" });
    expect(templateFormNeeds(site)).toEqual(["contact"]);
    const applied = prepareTemplateForStore(site, { defaultLocale: "ar", formIds: { contact: "c-123" } });
    expect(JSON.stringify(applied.pages[0]!.content.sections)).toContain('"form":"c-123"');
    expect(templateFormNeeds(applied)).toEqual([]);
    expect(templateFormNeeds(config({}))).toEqual([]);
  });
});

describe("faqPage", () => {
  const ITEMS = [qa("How long is delivery?", "Two to four days."), qa("Can I return it?", "Yes, within 14 days.")];

  it.each(BOTH)("draws each question as a details and summary with its answer in %s", (locale) => {
    const html = draw(faqPage(), locale, { heading: "Questions" }, ITEMS);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html).toMatch(/<summary[^>]*>[\s\S]*How long is delivery\?[\s\S]*<\/summary>/);
    expect(html).toContain("Two to four days.");
    expect(html).not.toContain("<script");
  });

  it("skips an item with no question or no answer", () => {
    const html = draw(faqPage(), "en", {}, [qa("", "Orphan answer"), qa("Orphan question", ""), ...ITEMS]);
    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html).not.toContain("Orphan");
  });

  it("hides the whole section with no usable item", () => {
    expect(draw(faqPage(), "en", {}, []).trim()).toBe("");
    expect(draw(faqPage(), "en", {}, [qa("", ""), qa("Only a question", "")]).trim()).toBe("");
  });

  it("drops a cleared heading and line, keeping the list", () => {
    const html = draw(faqPage(), "en", { heading: "", line: "" }, ITEMS);
    expect(html).not.toContain("<h1");
    expect(html).not.toContain("fq__line");
    expect(html.match(/<details/g)).toHaveLength(2);
  });

  it("wraps a very long Arabic question and answer", () => {
    const html = draw(faqPage(), "ar", {}, [qa(LONG_AR, LONG_AR)]);
    expect(html).toContain(LONG_AR);
    expect(faqPage().css).toContain("overflow-wrap");
  });

  it("has a question block with a question and an answer", () => {
    const block = (faqPage().schema.blocks as { type: string; settings: { id: string }[] }[])[0]!;
    expect(block.type).toBe("question");
    expect(block.settings.map((s) => s.id)).toEqual(["question", "answer"]);
  });
});
