import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { RenderContext } from "../core/types";
import type { DataRecord } from "../elements/data";
import { cleanCodeOutput } from "./code-output";
import { drawCodePieces } from "./draw-store-elements";
import { sanitizeCodeHtml } from "./sanitize-code";
import { elementPlaceholder, type StoreElementCall } from "./store-elements";

/** What the security review of F-121 found, one case each. */
const token = "t".repeat(32);
const ctx = (over: Partial<RenderContext> = {}) =>
  ({ mode: "public", locale: "en", dir: "ltr", imageUrl: (s: string) => s, store: { name: "S", contact: {} }, pages: [], catalog: { categories: [], products: {} }, Link: "a", codeSections: {}, ...over }) as unknown as RenderContext;
const draw = (calls: StoreElementCall[], context = ctx(), scope?: DataRecord) => {
  const html = calls.map((_call, i) => `<div>${elementPlaceholder(token, i)}</div>`).join("");
  const { output } = cleanCodeOutput({ html, elements: { token, calls } }, "n1");
  return renderToStaticMarkup(<>{drawCodePieces(output.tree!, "n1", context, scope)}</>);
};
const playlist = (...urls: string[]): StoreElementCall => ({ type: "video_playlist", args: { videos: urls.map((url) => ({ url })) } });
const YOUTUBE = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

describe("store elements", () => {
  it("never frame a file address in a playlist: that server could answer a page with scripts", () => {
    const html = draw([playlist("https://evil.example/pay.mp4", YOUTUBE)]);
    expect(html).toContain("<iframe");
    expect(html).not.toContain("evil.example");
    expect(draw([playlist("https://evil.example/pay.mp4")])).not.toContain("<iframe");
  });

  it("have a budget per page, and only two light ones in a repeated card", () => {
    const frames = (html: string) => html.split("<iframe").length - 1;
    const page = ctx();
    expect(frames(draw(Array.from({ length: 20 }, () => playlist(YOUTUBE)), page))).toBe(6);
    expect(frames(draw([playlist(YOUTUBE)], page))).toBe(0);
    expect(frames(draw([playlist(YOUTUBE)]))).toBe(1);
    const card = { kind: "productList", record: { id: "p1" } } as unknown as DataRecord;
    const video: StoreElementCall = { type: "video", args: { url: YOUTUBE } };
    expect(frames(draw([video, video, video], ctx(), card))).toBe(2);
    expect(frames(draw([playlist(YOUTUBE)], ctx(), card))).toBe(0);
  });

  it("draw nothing for a form id every object has", () => {
    for (const form of ["constructor", "toString", "__proto__"]) expect(draw([{ type: "form", args: { form } }], ctx({ forms: {} }))).toBe("<div></div>");
  });

  it("refuse a page title around them, which React would move out of the section", () => {
    const html = `<title>Hi</title><div>${elementPlaceholder(token, 0)}</div>`;
    const { output, issue } = cleanCodeOutput({ html, elements: { token, calls: [{ type: "theme_switch", args: {} }] } }, "n1");
    expect(output.tree).toBeUndefined();
    expect(issue?.code).toBe("element_markup");
  });
});

describe("cleaner", () => {
  it("keeps the section when a comparison handle has a wrong value", () => {
    expect(sanitizeCodeHtml('<div tabindex="0" data-sf-ba-handle="x">Hi</div>', { nodeId: "n1" })).toBe("<div>Hi</div>");
  });

  it("gives photos the host's resized copies, checked like a seller's", () => {
    const resizePhoto = (url: string, sizes: string) => ({ src: `/_next/image?url=${encodeURIComponent(url)}&w=1920&q=75`, srcSet: `/_next/image?url=${encodeURIComponent(url)}&w=640&q=75 640w`, sizes });
    const html = sanitizeCodeHtml('<img src="https://a.b/c.jpg" alt="x" sizes="50vw"><img src="https://a.b/d.jpg" srcset="https://a.b/d2.jpg 2x">', { nodeId: "n1", resizePhoto });
    expect(html).toContain('sizes="50vw"');
    expect(html).toContain("&amp;w=640&amp;q=75 640w");
    expect(html).toContain('srcset="https://a.b/d2.jpg 2x"');
    const evil = sanitizeCodeHtml('<img src="https://a.b/c.jpg">', { nodeId: "n1", resizePhoto: () => ({ src: "javascript:1", srcSet: "javascript:1 1w" }) });
    expect(evil).toBe('<img src="https://a.b/c.jpg" />');
    expect(sanitizeCodeHtml('<img src="https://a.b/c.jpg">', { nodeId: "n1" })).not.toContain("srcset");
  });
});

