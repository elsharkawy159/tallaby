import { describe, expect, it } from "vitest";
import { createPageSlots, PageQueueFullError, stripUnusedMarkup } from "./page-load.lib";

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

describe("createPageSlots", () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("runs few at once, queues some, refuses the rest and frees slots after a failure", async () => {
    const withSlot = createPageSlots({ maxActive: 2, maxQueued: 1 });
    const release: Array<() => void> = [];
    let running = 0;
    let most = 0;
    const job = () =>
      withSlot(async () => {
        most = Math.max(most, ++running);
        await new Promise<void>((resolve) => release.push(resolve));
        running--;
      });
    const jobs = [job(), job(), job()];
    await expect(job()).rejects.toBeInstanceOf(PageQueueFullError);
    while (release.length) {
      release.shift()!();
      await tick();
    }
    await Promise.all(jobs);
    expect(most).toBe(2);

    await expect(withSlot(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    await expect(withSlot(async () => "ok")).resolves.toBe("ok");
  });
});
