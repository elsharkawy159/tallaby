/**
 * Pieces the header and the footer share, as build-time strings (the renderer
 * blocks `render` and `include`, so nothing here is a Liquid snippet).
 */
import { bi, tr } from "./i18n";

/** A checkbox setting, labelled in both languages. */
export const toggle = (id: string, ar: string, en: string, on: boolean) => ({ id, type: "checkbox", label: bi(ar, en), default: on });
/** A text setting with a bilingual default (empty by default: the block then hides). */
export const field = (id: string, ar: string, en: string, defaults: [string, string] = ["", ""], type: "text" | "textarea" = "text") => ({
  id, type, label: bi(ar, en), default: bi(defaults[0], defaults[1]),
});
/** The "Links" block both parts take: when the seller adds one, the list replaces the store's pages. */
export const LINK_BLOCK = {
  type: "link",
  name: bi("رابط", "Link"),
  settings: [
    { id: "label", type: "text", label: bi("النص", "Text"), default: bi("", "") },
    { id: "url", type: "url", label: bi("الرابط", "Link") },
  ],
};

/**
 * The menu links: the seller's own `link` blocks when there are any, else the
 * store's pages (`menu.links`). `cls` goes on every anchor. An empty block
 * (no text or no link) is left out, so no empty anchor is printed.
 */
export const linkLoop = (cls: string): string => `{%- if section.blocks.size > 0 -%}
{%- for b in section.blocks -%}{%- if b.settings.url != blank and b.settings.label != blank -%}<a class="${cls}" href="{{ b.settings.url }}" {{ b.attributes }} data-setting="{{ b.id }}.label">{{ b.settings.label }}</a>{%- endif -%}{%- endfor -%}
{%- else -%}
{%- for l in menu.links -%}<a class="${cls}" href="{{ l.url }}">{{ l.title }}</a>{%- endfor -%}
{%- endif -%}`;

/** The logo image, else the store name (or the seller's own logo text). `pre`: the BEM block, `hd` or `ft`. */
export const brandMarkup = (pre: string, size = 160): string =>
  `<a class="${pre}__brand" href="{{ routes.root_url }}">{%- if shop.logo -%}<img class="${pre}__logo" src="{{ shop.logo.src }}" alt="{{ shop.name }}" loading="eager" sizes="${size}px">{%- else -%}<span class="${pre}__name" data-setting="logo_text">{{ s.logo_text | default: shop.name }}</span>{%- endif -%}</a>`;

/** Social links: the platform's icon, else its name. Nothing when the store has none. */
export const socialMarkup = (pre: string): string =>
  `{%- if s.show_social and shop.social.size > 0 -%}<ul class="${pre}__social" aria-label="${tr("تابعنا", "Follow us")}">{%- for p in shop.social -%}<li><a href="{{ p.url }}" aria-label="{{ p.name }}">{%- if p.icon -%}{{ p.icon }}{%- else -%}{{ p.name }}{%- endif -%}</a></li>{%- endfor -%}</ul>{%- endif -%}`;

/** Payment methods the checkout offers: the card's picture, else icon and name. Nothing when there are none. */
export const paymentsMarkup = (pre: string): string =>
  `{%- if s.show_payments and shop.payment_methods.size > 0 -%}<ul class="${pre}__pay" aria-label="${tr("طرق الدفع", "Payment methods")}">{%- for m in shop.payment_methods -%}<li>{%- if m.image -%}<img src="{{ m.image }}" alt="{{ m.name }}" height="24" loading="lazy" sizes="48px">{%- else -%}{%- if m.icon -%}{{ m.icon }}{%- endif -%}<span>{{ m.name }}</span>{%- endif -%}</li>{%- endfor -%}</ul>{%- endif -%}`;

/** CSS of a social row and a payments row, shared by the footer variants. */
export const socialAndPayCss = (pre: string): string => `
.${pre}__social, .${pre}__pay { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.${pre}__social a { display: inline-grid; place-items: center; min-block-size: 44px; min-inline-size: 44px; padding-inline: 12px; border: 1px solid currentColor; border-radius: 999px; text-decoration: none; font-size: 14px; }
.${pre}__social svg { inline-size: 20px; block-size: 20px; }
.${pre}__social a:hover { background: var(--sf-brand); color: var(--sf-brand-ink); border-color: var(--sf-brand); }
.${pre}__pay li { display: inline-flex; align-items: center; gap: 6px; min-block-size: 32px; padding-inline: 10px; border-radius: 8px; background: color-mix(in srgb, currentColor 8%, transparent); font-size: 13px; }
.${pre}__pay img { block-size: 24px; inline-size: auto; }
.${pre}__pay svg { inline-size: 18px; block-size: 18px; }`;
