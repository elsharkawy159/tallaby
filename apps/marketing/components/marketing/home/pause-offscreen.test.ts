import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const dir = path.join(process.cwd(), "components/marketing/home");
const LOOP = /\bmk-(?:bob|dot|shimmer|fill|toast|seq|pulse)\b|\banimate-blink\b|\bhero-float\b|"store-marquee /;
const sources = readdirSync(dir)
  .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
  .map((file) => ({ file, code: readFileSync(path.join(dir, file), "utf8") }));

describe("home page loops rest off screen", () => {
  it.each(sources.filter(({ code }) => LOOP.test(code)))("$file marks the box of its loops", ({ code }) => {
    expect(code).toContain("data-loops");
  });

  it("marks every moving strip", () => {
    for (const { code } of sources) expect(code.match(/data-loops\s+className="store-marquee /g)?.length ?? 0).toBe(code.match(/className="store-marquee /g)?.length ?? 0);
  });

  it("has the page's observer and the rule that pauses them", () => {
    expect(readFileSync("app/[locale]/(marketing)/(site)/page.tsx", "utf8")).toContain("<PauseOffscreen />");
    expect(readFileSync("app/[locale]/(marketing)/marketing.css", "utf8")).toContain("[data-loops][data-offscreen] *::after");
  });
});
