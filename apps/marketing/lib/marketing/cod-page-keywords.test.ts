import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findSolution } from "./solutions.lib";

/**
 * The cash on delivery page targets merchants (store builders with cash on
 * delivery), not shoppers, and sellers in any country. The free page links to
 * it with a cash on delivery anchor but keeps the phrase out of its own title
 * and H1, so the two pages don't compete.
 */

type Json = Record<string, any>;
type Question = { title: string; body: string; link?: string };

const read = (file: string): Json =>
  JSON.parse(readFileSync(path.join(__dirname, "../../messages/marketing", file), "utf8"));

const messages = { ar: read("keywords.ar.json"), en: read("keywords.en.json") };
const stripTags = (text: string) => text.replace(/<[^>]+>/g, "");
const COD = "/solutions/cash-on-delivery-store";
const cod = findSolution("cash-on-delivery-store")!;
const free = findSolution("free-online-store")!;

describe("cash on delivery page keywords", () => {
  it("Arabic title and H1 use the merchant-intent phrases and no other page's words", () => {
    const title = messages.ar.meta["solution-cash-on-delivery-store"].title as string;
    const h1 = stripTags(messages.ar.solutionPages["cash-on-delivery-store"].title);
    expect(title).toContain("إنشاء متجر إلكتروني بالدفع عند الاستلام");
    expect(h1).toContain("منصة متاجر الدفع عند الاستلام");
    for (const word of ["مجاني", "في مصر", "خطوات"]) {
      expect(title).not.toContain(word);
      expect(h1).not.toContain(word);
    }
  });

  it("English title leads with the builder phrase and the page doesn't lead with Egypt", () => {
    const title = messages.en.meta["solution-cash-on-delivery-store"].title as string;
    const page = messages.en.solutionPages["cash-on-delivery-store"];
    expect(title.startsWith("Online store builder with cash on delivery")).toBe(true);
    expect(stripTags(page.title)).toContain("cash on delivery");
    for (const text of [title, stripTags(page.title), page.lead]) expect(text).not.toContain("Egypt");
  });

  it("the free page links to the cash on delivery page without targeting it", () => {
    const index = free.featureHrefs!.indexOf(COD);
    expect(index).toBeGreaterThanOrEqual(0);
    const phrase = { ar: "الدفع عند الاستلام", en: "cash on delivery" } as const;
    for (const locale of ["ar", "en"] as const) {
      const page = messages[locale].solutionPages["free-online-store"];
      const title = messages[locale].meta["solution-free-online-store"].title as string;
      expect(title.toLowerCase()).not.toContain(phrase[locale]);
      expect(stripTags(page.title).toLowerCase()).not.toContain(phrase[locale]);
      expect((page.features[index].title as string).toLowerCase()).toContain(phrase[locale]);
    }
  });

  it("question sections match questionHrefs in both languages", () => {
    expect(cod.questionHrefs).toContain("/features/fake-order-protection");
    for (const locale of ["ar", "en"] as const) {
      const questions = messages[locale].solutionPages["cash-on-delivery-store"].questions as Question[];
      expect(questions).toHaveLength(cod.questionHrefs!.length);
      questions.forEach((question, i) => {
        expect(Boolean(question.link)).toBe(Boolean(cod.questionHrefs![i]));
        expect(question.body).not.toMatch(/\d+\s*(EGP|USD|جنيه|\$)/);
      });
    }
  });

  it("InstaPay and wallets are only ever offered in an Egypt-scoped sentence", () => {
    const egypt = { ar: "في مصر", en: "In Egypt" } as const;
    const instapay = { ar: /إنستاباي|المحافظ|محفظة/, en: /InstaPay|wallet/ } as const;
    for (const locale of ["ar", "en"] as const) {
      const page = messages[locale].solutionPages["cash-on-delivery-store"];
      const texts = [...(page.intro as string[]), ...(page.questions as Question[]).map((q) => q.body)];
      for (const sentence of texts.flatMap((text) => text.split(/(?<=[.؟?])\s+/))) {
        if (instapay[locale].test(sentence)) expect(sentence).toContain(egypt[locale]);
      }
    }
  });

  it("question bodies don't claim unshipped automation", () => {
    // Shipped: a dashboard button opens WhatsApp with a ready message the seller sends.
    const banned = {
      ar: ["تصل لعميلك رسالة", "24 ساعة", "خلال دقائق"],
      en: ["sends your customer", "24 hours", "within minutes"],
    } as const;
    for (const locale of ["ar", "en"] as const) {
      const questions = messages[locale].solutionPages["cash-on-delivery-store"].questions as Question[];
      for (const question of questions) {
        for (const phrase of banned[locale]) expect(question.body).not.toContain(phrase);
      }
    }
  });
});
