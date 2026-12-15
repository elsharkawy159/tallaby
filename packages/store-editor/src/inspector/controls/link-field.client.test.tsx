import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import type { ComponentNode } from "@workspace/store-sections";
import { EditorAdapterProvider } from "../../adapter.client";
import type { EditorAdapter } from "../../adapter.types";
import { CodeNodeInspector } from "../../code/code-inspector.client";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import type { EditorPage } from "../../state/editor.store";
import { Field } from "../editor-inspector.client";
import { LinkField, LinkPagesProvider } from "./link-field.client";

const link = en.storeEditor.inspector.link;
const adapter = { capabilities: { pages: true }, code: { preview: () => {} } } as unknown as EditorAdapter;

const render = (node: ReactNode, messages: typeof en = en, locale = "en") =>
  renderToString(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Cairo">
      <EditorAdapterProvider adapter={adapter}>{node}</EditorAdapterProvider>
    </NextIntlClientProvider>,
  );

const catalog = {
  products: [{ id: "p1", slug: "blue-shirt", title: { ar: "قميص", en: "Blue shirt" } }],
  categories: [{ id: "c1", name: { ar: "قمصان", en: "Shirts" }, productCount: 2, parentId: null, childCount: 0 }],
  forms: [],
} as never;

const pages: EditorPage[] = [
  { id: "home", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [] }, version: 1 },
  { id: "p", slug: "product", isHome: false, kind: "product", name: { en: "Product" }, seo: {}, showInNav: false, content: { sections: [] }, version: 1 },
  { id: "w", slug: "wholesale", isHome: false, name: { en: "Wholesale", ar: "الجملة" }, seo: {}, showInNav: true, content: { sections: [] }, version: 1 },
];

/** The options of the `<select>` with this id. */
const selectOf = (html: string, id: string) => html.split(`id="${id}"`)[1]?.split("</select>")[0] ?? "";

describe("link picker", () => {
  it("replaces the box of a Liquid url setting, and keeps the video link a box", () => {
    const node = {
      id: "n1",
      type: "code",
      props: {
        apiVersion: 1,
        name: "Hero",
        source: "<a href=\"{{ section.settings.link }}\">Go</a>",
        schema: {
          name: "Hero",
          settings: [
            { type: "url", id: "link", label: "Button link" },
            { type: "video_url", id: "video", label: "Video" },
          ],
        },
        settings: { link: "/products/blue-shirt", video: "https://youtu.be/abcdefghijk" },
        blocks: [],
      },
      children: [],
    } as unknown as ComponentNode;
    const html = render(<CodeNodeInspector node={node} onEdit={() => {}} locale="en" defaultLocale="en" uiLocale="en" catalog={catalog} storeId="s1" readOnly={false} />);
    const kinds = selectOf(html, "n1-s-link");
    expect(kinds).toContain(`aria-label="${link.kindLabel}"`);
    expect(kinds).toContain(`<option value="product" selected="">${link.kinds.product}</option>`);
    expect(kinds).toContain(link.kinds.whatsapp);
    // A Liquid link keeps only http and store paths: no call or email.
    expect(kinds).not.toContain(`value="phone"`);
    expect(kinds).not.toContain(`value="email"`);
    expect(selectOf(html, "n1-s-link-value")).toContain('<option value="blue-shirt" selected="">Blue shirt</option>');
    expect(html).toMatch(/<input[^>]*id="n1-s-video"[^>]*value="https:\/\/youtu.be\/abcdefghijk"/);
    expect(html).not.toContain('id="n1-s-video-value"');
  });

  it("offers every choice to an element link, and reads a WhatsApp link back", () => {
    const html = render(
      <Field id="f" prop={{ key: "href", label: { ar: "الرابط", en: "Link" }, type: "url" }} value="https://wa.me/201012345678" onChange={() => {}} uiLocale="en" catalog={catalog} />,
    );
    const kinds = selectOf(html, "f");
    for (const kind of ["home", "shop", "product", "category", "page", "whatsapp", "phone", "email", "web"]) expect(kinds).toContain(`value="${kind}"`);
    expect(kinds).toContain(`<option value="whatsapp" selected="">`);
    expect(html).toMatch(/id="f-value"[^>]*value="\+201012345678"/);
  });

  it("lists the store's pages and the built-in ones, not Home or the product page", () => {
    const html = render(
      <LinkPagesProvider pages={pages}>
        <LinkField id="l" value="/wholesale" onChange={() => {}} uiLocale="en" catalog={catalog} />
      </LinkPagesProvider>,
    );
    const options = selectOf(html, "l-value");
    expect(options).toContain('<option value="wholesale" selected="">Wholesale</option>');
    expect(options).toContain('<option value="faq">FAQ</option>');
    expect(options).not.toContain('value="product"');
    expect(options).not.toContain(">Home<");
  });

  it("shows a link it can't name as a web address, with a warning when unsafe", () => {
    const html = render(<LinkField id="l" value="javascript:alert(1)" onChange={() => {}} uiLocale="en" catalog={catalog} />);
    expect(selectOf(html, "l")).toContain(`<option value="web" selected="">`);
    expect(html).toContain(link.invalidWeb);
    expect(html).toContain('aria-invalid="true"');
  });

  it("speaks Arabic by default", () => {
    const html = render(<LinkField id="l" value="/" onChange={() => {}} uiLocale="ar" catalog={catalog} />, ar as typeof en, "ar");
    expect(selectOf(html, "l")).toContain(`<option value="home" selected="">${ar.storeEditor.inspector.link.kinds.home}</option>`);
  });
});
