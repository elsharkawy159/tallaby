import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PreviewShot } from "@workspace/store-sections/template-preview";
import { TemplateThumb } from "./template-thumb";

const shot: PreviewShot = {
  src: "/template-previews/tallaby-classic.en.webp",
  width: 600,
  height: 2646,
  mobile: { src: "/template-previews/tallaby-classic.en.mobile.webp", width: 600, height: 2646 },
  edition: null,
};

const img = (html: string) => html.match(/<img[^>]*>/)?.[0] ?? "";

describe("TemplateThumb loading priority", () => {
  it("lazy-loads card shots by default", () => {
    const tag = img(renderToStaticMarkup(<TemplateThumb shot={shot} liveSrc="/x" />));
    expect(tag).toContain('loading="lazy"');
    expect(tag).not.toMatch(/fetchpriority="high"/i);
  });

  it("loads the priority (first, LCP) card eagerly with high fetch priority", () => {
    const tag = img(renderToStaticMarkup(<TemplateThumb shot={shot} liveSrc="/x" priority />));
    expect(tag).toContain('loading="eager"');
    expect(tag).toMatch(/fetchpriority="high"/i);
  });
});
