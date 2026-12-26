import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FIRST_CARDS, type RenderContext } from "../core/types";
import { cleanCodeOutput } from "./code-output";
import { drawCodePieces } from "./draw-store-elements";
import { elementPlaceholder } from "./store-elements";

const img = (n: number, loading: string) => `<img src="https://cdn.test/${n}.jpg" alt="" loading="${loading}">`;
const tags = (html: string) => html.match(/<img[^>]*>/g) ?? [];

describe("first photos of a code section", () => {
  it("gives a hero's eager photos high priority, two at most, and leaves lazy ones", () => {
    const html = img(1, "lazy") + img(2, "eager") + img(3, "eager") + img(4, "eager");
    const out = tags(cleanCodeOutput({ html }, "n1", undefined, undefined, "hero").output.html);
    expect(out.map((tag) => tag.includes('fetchpriority="high"'))).toEqual([false, true, true, false]);
  });

  it("loads the first /products cards at once, without high priority", () => {
    const html = Array.from({ length: FIRST_CARDS + 2 }, (_, n) => img(n, "lazy")).join("");
    const out = tags(cleanCodeOutput({ html }, "n1", undefined, undefined, "cards").output.html);
    expect(out.map((tag) => tag.includes('loading="eager"'))).toEqual([true, true, true, true, false, false]);
    expect(out.join("")).not.toContain("fetchpriority");
  });

  it("never takes the priority from the section's own source", () => {
    const html = '<img src="https://cdn.test/a.jpg" alt="" loading="eager" fetchpriority="high">';
    expect(cleanCodeOutput({ html }, "n1").output.html).not.toContain("fetchpriority");
  });

  it("keeps it when store elements split the section into React pieces", () => {
    const token = "t".repeat(32);
    const html = `${img(1, "eager")}<div>${elementPlaceholder(token, 0)}</div>`;
    const { output } = cleanCodeOutput({ html, elements: { token, calls: [{ type: "theme_switch", args: {} }] } }, "n1", undefined, undefined, "hero");
    expect(output.tree).toBeDefined();
    const ctx = { mode: "public", locale: "en", dir: "ltr", store: { name: "S" }, pages: [], catalog: { categories: [], products: {} }, codeSections: {} } as unknown as RenderContext;
    expect(renderToStaticMarkup(<>{drawCodePieces(output.tree!, "n1", ctx, undefined)}</>)).toContain('fetchPriority="high"');
  });
});
