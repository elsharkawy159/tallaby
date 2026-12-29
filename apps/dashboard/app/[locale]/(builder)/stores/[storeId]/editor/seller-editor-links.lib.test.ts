import { describe, expect, it } from "vitest";
import { resolveEditorLinks } from "@workspace/store-editor/lib/editor-links.lib";
import { sellerEditorLinks } from "./seller-editor-links.lib";

const ALL = { aiEditor: true, codeBlocks: true };
const NONE = { aiEditor: false, codeBlocks: false };
const absoluteLinks = (locale: "ar" | "en") =>
  Object.entries(resolveEditorLinks("s1", sellerEditorLinks("s1", locale, ALL))).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].startsWith("/"),
  );

describe("sellerEditorLinks", () => {
  it("keeps an English seller on /en for every link out of the editor", () => {
    const links = absoluteLinks("en");
    expect(links.map(([key]) => key)).toEqual(expect.arrayContaining(["back", "design", "headerFooter", "settings", "formSubmissions", "formEditBase", "aiCredits"]));
    for (const [key, href] of links) expect(href, key).toMatch(/^\/en\//);
  });

  it("leaves Arabic links without a prefix", () => {
    for (const [key, href] of absoluteLinks("ar")) expect(href, key).not.toMatch(/^\/(ar|en)\//);
  });

  it("offers the other editors only where their switches are on", () => {
    expect(sellerEditorLinks("s1", "en", NONE)).toMatchObject({ aiEditor: null, manualEditor: null, codeEditor: null });
    expect(sellerEditorLinks("s1", "en", { aiEditor: true, codeBlocks: false })).toMatchObject({ codeEditor: null });
    expect(sellerEditorLinks("s1", "en", { aiEditor: true, codeBlocks: false }).manualEditor).toMatch(/^\/en\//);
  });
});
