import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * On desktop `.seller-shell` is the dashboard's dark frame (app/globals.css),
 * made for the (main) layout, which puts a light panel on it. A page of its own
 * has no panel, so `bg-background` alone leaves its dark text on the dark frame:
 * it needs `bg-background!`.
 */
const WITH_A_PANEL = "[locale]/(main)/layout.tsx";

describe("pages outside the dashboard's frame", () => {
  it("keep their light background on desktop", () => {
    const shells = readdirSync(__dirname, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => file.split(sep).join("/"))
      .flatMap((file) => [...readFileSync(join(__dirname, file), "utf8").matchAll(/className="([^"]*\bseller-shell\b[^"]*)"/g)].map((match) => ({ file, classes: match[1]!.split(/\s+/) })));
    expect(shells.length).toBeGreaterThan(8);
    expect(shells.filter((shell) => shell.file !== WITH_A_PANEL && shell.classes.includes("bg-background")).map((shell) => shell.file)).toEqual([]);
  });
});
