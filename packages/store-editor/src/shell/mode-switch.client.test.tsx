import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { editorModes } from "../lib/editor-modes.lib";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { ModeSwitch } from "./mode-switch.client";

const links = { aiEditor: null, manualEditor: "/m", blocksEditor: "/b", codeEditor: "/c" };
const render = (locale: "ar" | "en", modes: ReturnType<typeof editorModes>) =>
  renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      <ModeSwitch modes={modes} onSwitch={() => {}} />
    </NextIntlClientProvider>,
  );

describe("ModeSwitch", () => {
  it("is nothing with one way to edit", () => {
    expect(render("en", editorModes({}, "manual"))).toBe("");
  });

  it("marks the current mode and links to the two others", () => {
    const html = render("en", editorModes(links, "code"));
    expect(html).toMatch(/<a[^>]*href="\/m"[^>]*aria-label="Edit with Drag &amp; Drop"/);
    expect(html).toMatch(/<a[^>]*href="\/b"[^>]*aria-label="Edit with UI Blocks"/);
    expect(html).not.toContain('href="/c"');
    expect(html).toMatch(/aria-current="true"(?:(?!<\/span>)[\s\S])*Code Editor<\/span>/);
  });

  it("keeps only the open mode's name on phones when there are two, so Publish stays on the screen", () => {
    const html = render("en", editorModes({ ...links, blocksEditor: null }, "code"));
    expect(html).toMatch(/<span class="max-sm:sr-only">Drag &amp; Drop<\/span>/);
    expect(html).toMatch(/<span>Code Editor<\/span>/);
  });

  it("keeps Drag & Drop in English in Arabic", () => {
    const html = render("ar", editorModes(links, "manual"));
    expect(html).toContain("Drag &amp; Drop");
    expect(html).toContain("محرر الكود");
    expect(html).not.toContain("السحب");
  });
});
