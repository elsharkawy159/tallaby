import { describe, expect, it } from "vitest";
import { checkLiquidSource, MAX_SNIPPET_DEPTH } from "./liquid.server";
import type { LiquidScope } from "./liquid-objects";
import { renderAsLive } from "./render-liquid.test-lib";

const scope = {
  section: { id: "s1", settings: { title: "Hello" }, blocks: [] },
  shop: { name: "Nour & Co" },
  products: [{ title: "One" }, { title: "<Two>" }],
} as unknown as LiquidScope;

const draw = (source: string, snippets?: Record<string, string>) =>
  renderAsLive(source, scope, { locale: "en", currency: "EGP" }, snippets && new Map(Object.entries(snippets)));
const html = (source: string, snippets: Record<string, string>) => {
  const out = draw(source, snippets);
  expect(out.error).toBeUndefined();
  return out.html;
};

describe("{% render %}", () => {
  it("stays refused where the caller gives no snippets", () => {
    expect(checkLiquidSource("{% render 'price' %}")).toMatchObject([{ code: "tag_not_allowed", params: { tag: "render" } }]);
    expect(draw("{% render 'price' %}").error).toMatchObject({ kind: "parse", code: "tag_not_allowed" });
    // The same text, first parsed with snippets, is still refused without them.
    expect(html("{% render 'price' %}", { price: "ok" })).toBe("ok");
    expect(draw("{% render 'price' %}").error?.code).toBe("tag_not_allowed");
  });

  it("gives a snippet its arguments and the page's data, escaped", () => {
    expect(html("{% render 'a', text: section.settings.title, n: 2 %}", { a: "{{ text }} {{ n }} {{ shop.name }}" })).toBe("Hello 2 Nour &amp; Co");
  });

  it("keeps the section's variables out of a snippet, and the snippet's out of the section", () => {
    expect(html("{% assign x = 'mine' %}{% render 'a' %}[{{ x }}][{{ y }}]", { a: "({{ x }}){% assign x = 'theirs' %}{% assign y = 1 %}" })).toBe("()[mine][]");
  });

  it("draws once for each item of a list", () => {
    expect(html("{% render 'card' for products as product, tag: 'b' %}", { card: "{{ forloop.index }}{{ product.title }}{{ tag }}{% unless forloop.last %},{% endunless %}" })).toBe("1Oneb,2&lt;Two&gt;b");
    expect(html("{% render 'card' for nothing as product %}", { card: "x" })).toBe("");
    expect(html("{% render 'card', for: 'you' %}", { card: "{{ for }}" })).toBe("you");
  });

  it("ends a break inside the snippet only", () => {
    expect(html("{% for i in (1..2) %}{% render 'a' %}{{ i }}{% endfor %}", { a: "{% for j in (1..3) %}{% break %}{% endfor %}-" })).toBe("-1-2");
  });

  it("collects a snippet's store elements with the section's", () => {
    const out = draw("{% store_element 'search' %}{% render 'a' %}", { a: "{% store_element 'account_button' %}" });
    expect(out.elements?.calls.map((call) => call.type)).toEqual(["search", "account_button"]);
  });

  it("works inside {% liquid %}", () => {
    expect(html("{% liquid\n  render 'a', x: 1\n%}", { a: "{{ x }}" })).toBe("1");
  });
});

describe("limits", () => {
  it("stops a snippet that draws itself", () => {
    expect(draw("{% render 'a' %}", { a: "x{% render 'a' %}" })).toMatchObject({ html: "", error: { kind: "limit", code: "snippet_depth", params: { max: MAX_SNIPPET_DEPTH } } });
  });

  it("shares the section's time and memory", () => {
    const out = draw("{% for i in (1..1000) %}{% render 'a' %}{% endfor %}", { a: "{% for j in (1..1000) %}{% render 'b' %}{% endfor %}", b: "{% for k in (1..1000) %}x{% endfor %}" });
    expect(out.html).toBe("");
    expect(out.error?.kind).toBe("limit");
  });

  it("caps the list it draws for", () => {
    expect(draw("{% render 'a' for (1..5000) as n %}", { a: "x" }).error?.code).toBe("range_too_large");
  });
});

describe("mistakes", () => {
  const codes = (source: string, names: string[] = ["price"]) => checkLiquidSource(source, new Set(names)).map((issue) => issue.code);

  it("are found when the section is saved", () => {
    expect(codes("{% render 'price', product: x %}")).toEqual([]);
    expect(codes("{% render 'nope' %}")).toEqual(["snippet_unknown"]);
    for (const source of ["{% render price %}", "{% render '../price' %}", "{% render %}", "{% render 'Price' %}"]) expect(codes(source), source).toEqual(["snippet_name"]);
    for (const source of ["{% render 'price' for x %}", "{% render 'price' for x as %}", "{% render 'price', product %}", "{% render 'price' with x as y %}"]) expect(codes(source), source).toEqual(["snippet_args"]);
  });

  it("name the snippet, never a line of the section", () => {
    const out = draw("<p>\n{% render 'a' %}", { a: "\n\n{{ 1 | nope }}" });
    expect(out.error).toMatchObject({ code: "unknown_filter" });
    expect(out.error?.message).toContain('snippet "a"');
    expect(out.error?.message).not.toMatch(/line \d/);
    expect(draw("{% render 'gone' %}", { a: "" }).error?.code).toBe("snippet_unknown");
  });
});
