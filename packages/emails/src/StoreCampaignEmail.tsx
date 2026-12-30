import { Body, Head, Html, Preview } from "@react-email/components";
import type { CSSProperties, ReactNode } from "react";
import { getEmailMessages, interpolate } from "./i18n/index.js";
import { mixHex, PLATFORM_BRAND, readableOn, type EmailBrand } from "./kit/brand.js";
import { BrandMark, Callout, emailFrame, FooterLink, isolateLtr, mobileCss, Table, type EmailFrame } from "./kit/components.js";
import { parsePlainText, type InlinePart } from "./kit/plain-text.js";
import type { BaseEmailProps } from "./kit/types.js";
import { storeSocialIcon } from "./theme/tokens.js";

type Align = "start" | "center";

export interface StoreCampaignProduct {
  name: string;
  imageUrl?: string | null | undefined;
  url: string;
  /** Pre-formatted, e.g. "350 جنيه"; null hides it. */
  price?: string | null | undefined;
  /** The price before the offer. */
  oldPrice?: string | null | undefined;
}

/** A design block with everything looked up: real addresses, products and the coupon's code. */
export type StoreCampaignBlock =
  | { type: "header"; align: Align }
  | { type: "heading"; text: string; align: Align }
  /** Seller text: paragraphs, line breaks, **bold**, "- " lists. Never HTML. */
  | { type: "text"; text: string; align: Align }
  | { type: "image"; src: string; alt: string; href: string | null }
  | { type: "button"; label: string; href: string; align: Align }
  | { type: "products"; layout: "grid" | "list"; items: StoreCampaignProduct[] }
  | { type: "coupon"; code: string; text: string }
  | { type: "divider" }
  | { type: "social"; links: { platform: string; label: string; url: string }[] };

export interface StoreCampaignStyle {
  /** Null: the store's own colour. */
  headerColor: string | null;
  buttonColor: string | null;
  backgroundColor: string | null;
  font: "store" | "sans" | "serif";
}

export interface StoreCampaignFooter {
  note: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
}

export interface StoreCampaignEmailProps extends BaseEmailProps {
  storeName: string;
  /** 'campaign' (F-16a) or 'winback' (F-16e): picks the reason in the footer. */
  kind?: "campaign" | "winback";
  subject: string;
  blocks: StoreCampaignBlock[];
  style: StoreCampaignStyle;
  footer: StoreCampaignFooter;
  unsubscribeUrl: string;
  /** Test send to the seller: shows a small banner. */
  test?: boolean;
}

const BODY_COLOR = "#4a4a4a";
const INK = "#171717";
const LINE = "#e5e5e5";
const CARD = "#ffffff";
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "Arial,Helvetica,Tahoma,sans-serif";

/** Dark enough to read on the white card, whatever colour the seller picked. */
const inkFrom = (color: string) => (readableOn(color) === "#ffffff" ? color : mixHex(color, "#000000", 0.6));

function styledBrand(brand: EmailBrand, style: StoreCampaignStyle): EmailBrand {
  const primary = style.headerColor ?? brand.primary;
  const accent = style.buttonColor ?? brand.accent;
  return {
    ...brand,
    primary,
    onPrimary: readableOn(primary),
    accent,
    onAccent: readableOn(accent),
    canvas: style.backgroundColor ?? brand.canvas,
    ...(style.font === "store" ? {} : { fontFamily: null, fontUrl: null }),
  };
}

function Inline({ parts }: { parts: InlinePart[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.bold ? (
          <strong key={i} style={{ color: INK }}>
            {part.text}
          </strong>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

const textAlign = (f: EmailFrame, align: Align) => (align === "center" ? "center" : f.start);

function RichText({ f, text, align }: { f: EmailFrame; text: string; align: Align }) {
  const style: CSSProperties = { textAlign: textAlign(f, align), fontFamily: f.font, fontSize: 15, lineHeight: "28px", color: BODY_COLOR };
  return (
    <>
      {parsePlainText(text).map((block, i) =>
        block.kind === "list" ? (
          <ul key={i} dir={f.dir} style={{ ...style, textAlign: f.start, margin: i ? "14px 0 0" : 0, padding: f.dir === "rtl" ? "0 22px 0 0" : "0 0 0 22px" }}>
            {block.items.map((item, j) => (
              <li key={j}>
                <Inline parts={item} />
              </li>
            ))}
          </ul>
        ) : (
          <div key={i} style={{ ...style, paddingTop: i ? 14 : 0 }}>
            {block.lines.map((line, j) => (
              <span key={j}>
                {j > 0 ? <br /> : null}
                <Inline parts={line} />
              </span>
            ))}
          </div>
        ),
      )}
    </>
  );
}

/** One full-width row of the card. */
function Section({ children, padding = "12px 32px", bg = CARD, align }: { children: ReactNode; padding?: string; bg?: string; align?: "center" }) {
  return (
    <tr>
      <td className="px" align={align} bgcolor={bg} style={{ backgroundColor: bg, padding }}>
        {children}
      </td>
    </tr>
  );
}

function Price({ f, product, was }: { f: EmailFrame; product: StoreCampaignProduct; was: string }) {
  if (!product.price) return null;
  return (
    <div style={{ paddingTop: 2, fontFamily: f.font, fontSize: 14, lineHeight: "22px", fontWeight: 700, color: INK }}>
      {product.price}
      {product.oldPrice ? (
        <>
          {"\u00a0\u00a0"}
          <span title={`${was} ${product.oldPrice}`} style={{ fontSize: 13, fontWeight: 400, color: "#808080", textDecoration: "line-through" }}>
            {product.oldPrice}
          </span>
        </>
      ) : null}
    </div>
  );
}

function ProductPicture({ product, size }: { product: StoreCampaignProduct; size: number | "full" }) {
  const box: CSSProperties = { display: "block", border: `1px solid ${LINE}`, borderRadius: 10, backgroundColor: "#f7f7f7", boxSizing: "border-box" };
  const width = size === "full" ? 252 : size;
  const fit: CSSProperties = size === "full" ? { width: "100%", height: "auto", aspectRatio: "1 / 1" } : { width: size, height: size };
  return (
    <a href={product.url} style={{ display: "block", textDecoration: "none" }}>
      {product.imageUrl ? (
        <img src={product.imageUrl} width={width} alt={product.name} style={{ ...box, ...fit, objectFit: "cover" }} />
      ) : (
        <div style={{ ...box, ...fit, ...(size === "full" ? { minHeight: 120 } : {}) }} />
      )}
    </a>
  );
}

function ProductList({ f, items, was }: { f: EmailFrame; items: StoreCampaignProduct[]; was: string }) {
  return (
    <Table f={f}>
      {items.map((product, i) => (
        <tr key={i}>
          <td width="104" valign="top" style={{ padding: "8px 0", width: 104 }}>
            <ProductPicture product={product} size={88} />
          </td>
          <td valign="middle" style={{ padding: "8px 0", textAlign: f.start, fontFamily: f.font }}>
            <a href={product.url} style={{ fontSize: 15, lineHeight: "24px", fontWeight: 600, color: INK, textDecoration: "none" }}>
              {product.name}
            </a>
            <Price f={f} product={product} was={was} />
          </td>
        </tr>
      ))}
    </Table>
  );
}

function ProductGrid({ f, items, was }: { f: EmailFrame; items: StoreCampaignProduct[]; was: string }) {
  const rows = Array.from({ length: Math.ceil(items.length / 2) }, (_, i) => items.slice(i * 2, i * 2 + 2));
  const cell = (product: StoreCampaignProduct) => (
    <>
      <ProductPicture product={product} size="full" />
      <div style={{ paddingTop: 10, textAlign: f.start, fontFamily: f.font }}>
        <a href={product.url} style={{ fontSize: 14, lineHeight: "22px", fontWeight: 600, color: INK, textDecoration: "none" }}>
          {product.name}
        </a>
        <Price f={f} product={product} was={was} />
      </div>
    </>
  );
  return (
    <Table f={f} style={{ tableLayout: "fixed" }}>
      {rows.map(([first, second], i) => (
        <tr key={i}>
          {[first, second].map((product, j) => {
            const inner = (j === 0) === (f.dir === "ltr") ? "0 8px 0 0" : "0 0 0 8px";
            return (
              <td key={j} width="50%" valign="top" style={{ width: "50%", padding: inner, paddingTop: i ? 20 : 0 }}>
                {product ? cell(product) : null}
              </td>
            );
          })}
        </tr>
      ))}
    </Table>
  );
}

function Coupon({ f, code, text, label }: { f: EmailFrame; code: string; text: string; label: string }) {
  const color = inkFrom(f.brand.accent);
  return (
    <Table f={f} bg="#fafafa" style={{ border: `2px dashed ${color}`, borderRadius: 12 }}>
      <tr>
        <td align="center" style={{ padding: "18px 20px", textAlign: "center", fontFamily: f.font }}>
          <div style={{ fontSize: 13, lineHeight: "20px", color: BODY_COLOR }}>{label}</div>
          <div dir="ltr" style={{ padding: "4px 0", fontSize: 24, lineHeight: "36px", fontWeight: 700, letterSpacing: 2, color }}>
            {code}
          </div>
          {text ? <div style={{ fontSize: 13, lineHeight: "22px", color: BODY_COLOR }}>{text}</div> : null}
        </td>
      </tr>
    </Table>
  );
}

function CampaignBlock({ f, block }: { f: EmailFrame; block: StoreCampaignBlock }) {
  const copy = getEmailMessages(f.locale).storeCampaign;
  switch (block.type) {
    case "header":
      return (
        <Section bg={f.brand.primary} padding="22px 32px">
          <div style={{ textAlign: textAlign(f, block.align) }}>
            <BrandMark f={f} />
          </div>
        </Section>
      );
    case "heading":
      return block.text ? (
        <Section padding="16px 32px 4px">
          <h1 className="h1" style={{ margin: 0, textAlign: textAlign(f, block.align), fontFamily: f.font, fontSize: 28, lineHeight: "40px", fontWeight: 700, color: INK }}>
            {block.text}
          </h1>
        </Section>
      ) : null;
    case "text":
      return block.text ? (
        <Section padding="8px 32px">
          <RichText f={f} text={block.text} align={block.align} />
        </Section>
      ) : null;
    case "image": {
      const picture = <img src={block.src} width={536} alt={block.alt} style={{ display: "block", width: "100%", height: "auto", border: 0, borderRadius: 10 }} />;
      return (
        <Section>
          {block.href ? (
            <a href={block.href} style={{ display: "block", textDecoration: "none" }}>
              {picture}
            </a>
          ) : (
            picture
          )}
        </Section>
      );
    }
    case "button":
      return (
        <Section padding="16px 32px">
          <table role="presentation" cellPadding={0} cellSpacing={0} border={0} align={block.align === "center" ? "center" : f.start}>
            <tbody>
              <tr>
                <td align="center" bgcolor={f.brand.accent} style={{ backgroundColor: f.brand.accent, borderRadius: 10 }}>
                  <a
                    href={block.href}
                    style={{ display: "inline-block", padding: "13px 32px", fontFamily: f.font, fontSize: 15, lineHeight: "24px", fontWeight: 700, color: f.brand.onAccent, textDecoration: "none" }}
                  >
                    {block.label}
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </Section>
      );
    case "products":
      if (!block.items.length) return null;
      return <Section>{block.layout === "grid" ? <ProductGrid f={f} items={block.items} was={copy.was} /> : <ProductList f={f} items={block.items} was={copy.was} />}</Section>;
    case "coupon":
      return (
        <Section>
          <Coupon f={f} code={block.code} text={block.text} label={copy.couponLabel} />
        </Section>
      );
    case "divider":
      return (
        <Section>
          <div style={{ borderTop: `1px solid ${LINE}`, fontSize: 0, lineHeight: "1px" }}>&nbsp;</div>
        </Section>
      );
    case "social":
      if (!block.links.length) return null;
      return (
        <Section align="center">
          {block.links.map((link) => (
            <a key={link.platform} href={link.url} style={{ display: "inline-block", padding: "4px 6px", textDecoration: "none" }}>
              <img src={storeSocialIcon(link.platform)} width={32} height={32} alt={link.label} style={{ display: "inline-block", width: 32, height: 32, border: 0 }} />
            </a>
          ))}
        </Section>
      );
  }
}

/** The store's own details and the unsubscribe link. Always there; the link can't be removed. */
function CampaignFooter({ f, storeName, footer, reason, unsubscribeUrl }: { f: EmailFrame; storeName: string; footer: StoreCampaignFooter; reason: string; unsubscribeUrl: string }) {
  const copy = getEmailMessages(f.locale).storeCampaign;
  const contact = [
    footer.email,
    footer.phone && `${copy.phone}: ${isolateLtr(footer.phone)}`,
    footer.whatsapp && `${copy.whatsapp}: ${isolateLtr(footer.whatsapp)}`,
  ].filter(Boolean);
  // Reads on any background the seller picks.
  const color = readableOn(f.brand.canvas) === "#ffffff" ? "#e5e5e5" : "#5f5f5f";
  return (
    <div style={{ fontFamily: f.font, fontSize: 12, lineHeight: "22px", color, textAlign: "center" }}>
      <div style={{ fontSize: 13, fontWeight: 700 }}>{storeName}</div>
      {footer.note
        ? footer.note.split("\n").map((line, i) => <div key={i}>{line || "\u00a0"}</div>)
        : null}
      {contact.length ? <div>{contact.join(" · ")}</div> : null}
      {footer.address ? <div>{footer.address}</div> : null}
      <div style={{ paddingTop: 8 }}>
        {interpolate(reason, { store: storeName })}{" "}
        <FooterLink href={unsubscribeUrl}>
          <span style={{ color, textDecoration: "underline" }}>{copy.unsubscribe}</span>
        </FooterLink>
      </div>
    </div>
  );
}

const firstWords = (blocks: StoreCampaignBlock[]) =>
  (blocks.find((block) => block.type === "text" && block.text.trim()) as { text: string } | undefined)?.text
    .split("\n")
    .find((line) => line.trim())
    ?.replace(/\*\*/g, "")
    .trim()
    .slice(0, 140) ?? "";

/**
 * Customer: a store's marketing email (F-16a) or win-back email (F-16e), as
 * the seller designed it (F-198). It is the store's email: no Tallaby logo,
 * accounts or links. Every address in it was made by the server from the
 * store's own pages; the seller's words are rendered as text, never as HTML.
 */
export const StoreCampaignEmail = ({
  storeName,
  kind = "campaign",
  subject,
  blocks,
  style,
  footer,
  unsubscribeUrl,
  test = false,
  locale = "en",
  brand = PLATFORM_BRAND,
}: StoreCampaignEmailProps) => {
  const look = styledBrand(brand, style);
  const frame = emailFrame(look, locale);
  const f = style.font === "store" ? frame : { ...frame, font: style.font === "serif" ? SERIF : SANS };
  const messages = getEmailMessages(locale);

  return (
    <Html lang={locale} dir={f.dir}>
      <Head>
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <title>{subject}</title>
        {look.fontUrl ? <link href={look.fontUrl} rel="stylesheet" /> : null}
        <style>{mobileCss}</style>
      </Head>
      <Preview>{firstWords(blocks) || subject}</Preview>
      <Body dir={f.dir} style={{ margin: 0, padding: 0, backgroundColor: look.canvas, WebkitTextSizeAdjust: "100%" }}>
        <Table f={f} bg={look.canvas}>
          <tr>
            <td align="center" style={{ padding: "24px 12px" }}>
              <table role="presentation" cellPadding={0} cellSpacing={0} border={0} dir={f.dir} width="600" style={{ width: "100%", maxWidth: 600 }}>
                <tbody>
                  <tr>
                    <td bgcolor={CARD} style={{ backgroundColor: CARD, borderRadius: 12, overflow: "hidden" }}>
                      <Table f={f}>
                        {test ? (
                          <Section>
                            <Callout f={f} tone="warning" marginTop={0}>
                              {messages.storeCampaign.testBanner}
                            </Callout>
                          </Section>
                        ) : null}
                        {blocks.map((block, i) => (
                          <CampaignBlock key={i} f={f} block={block} />
                        ))}
                        <Section padding="8px 32px">{"\u00a0"}</Section>
                      </Table>
                    </td>
                  </tr>
                  <tr>
                    <td align="center" className="px" style={{ padding: "20px 32px 0" }}>
                      <CampaignFooter
                        f={f}
                        storeName={storeName}
                        footer={footer}
                        reason={kind === "winback" ? messages.winback.reason : messages.storeCampaign.reason}
                        unsubscribeUrl={unsubscribeUrl}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </Table>
      </Body>
    </Html>
  );
};

export default StoreCampaignEmail;
