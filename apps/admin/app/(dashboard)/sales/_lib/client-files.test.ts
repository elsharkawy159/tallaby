import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const sources = readdirSync(ROOT, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
  .map((file) => ({ file: file.replaceAll("\\", "/"), source: readFileSync(join(ROOT, file), "utf8") }));
const imports = (source: string) => [...source.matchAll(/import\s+(type\s+)?[^;]*?from\s+"([^"]+)"/g)].map(([, type, from]) => ({ type: Boolean(type), from: from! }));

describe("what reaches the browser", () => {
  const browser = sources.filter(({ file, source }) => source.startsWith('"use client"') || /\.(lib|copy)\.ts$/.test(file));

  it("covers the client files and what they share", () => {
    expect(browser.map(({ file }) => file)).toEqual(expect.arrayContaining(["_components/person-form.client.tsx", "_lib/sales-form.lib.ts", "_lib/sales.copy.ts"]));
  });

  it.each(browser)("$file never imports pay code, and takes only types from the server", ({ source }) => {
    for (const { type, from } of imports(source)) {
      expect(from).not.toMatch(/sales\/private/);
      if (/@workspace\/(db|lib\/sales\/server)|(?:sales|leads|conflicts)-pages\.server$/.test(from)) expect(type, from).toBe(true);
    }
  });

  it("only the page data and the actions import pay code", () => {
    const users = sources.filter(({ source }) => imports(source).some(({ from }) => from.includes("sales/private"))).map(({ file }) => file);
    expect(users.sort()).toEqual(["_lib/sales-pages.server.ts", "sales.server.ts"]);
  });

  it("uses start and end, never left and right", () => {
    for (const { file, source } of sources) expect(source, file).not.toMatch(/["\s](?:[a-z]+:)*(?:text-(?:left|right)|[mp][lr]-\d|(?:left|right)-\d|border-[lr]\b)/);
  });
});
