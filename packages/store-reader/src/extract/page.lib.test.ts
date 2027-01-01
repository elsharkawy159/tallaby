import { describe, expect, it } from "vitest";
import { stripUnusedMarkup } from "./page.lib";

describe("stripUnusedMarkup", () => {
  it("drops scripts, styles, SVG and comments, and keeps JSON-LD and content", () => {
    const html =
      '<head><SCRIPT src="a.js">var x = "<p>";</SCRIPT><style>p{}</style><script type="application/ld+json">{"name":"A"}</script></head>' +
      "<!-- note --><body><svg><path/></svg><h1>Shoe İ حذاء</h1><noscript>no</noscript></body>";
    expect(stripUnusedMarkup(html)).toBe('<head><script type="application/ld+json">{"name":"A"}</script></head><body><h1>Shoe İ حذاء</h1></body>');
  });

  it("keeps an unclosed tag as it is", () => {
    expect(stripUnusedMarkup("<p>a</p><!-- b <script>c</script><p>d</p>")).toBe("<p>a</p><!-- b <p>d</p>");
  });

  it("stays fast on a 4 MB page of unclosed tags", () => {
    for (const piece of ["<!--", "<script>", "<svg ", "<style><!--"]) {
      const started = performance.now();
      stripUnusedMarkup(piece.repeat(Math.floor((4 * 1024 * 1024) / piece.length)));
      expect(performance.now() - started, piece).toBeLessThan(3000);
    }
  });
});
