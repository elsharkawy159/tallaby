# Liquid kit

Shared Liquid sections for niche themes (spec: `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`).

## Folder structure

```
templates/kit/
  compose.ts      KitSection, composeSection, kitSections
  styles/base.ts  BASE_CSS (reset, type scale, buttons, container)
  sections/       one file per kit section (header, footer, hero-split, hero-full,
                  hero-editorial, collection-grid, collection-rail, products, ...)
  snippets/       shared markup and CSS strings that sections splice in
                  (chrome, icons, i18n, hero-parts, collection-parts)
  index.ts        public API: KitSection, composeSection, kitSections, BASE_CSS
```

## The rule

A kit section takes **everything** through its schema settings. A template
changes a section with settings and tokens (`--sf-*`), never by forking it.
If a template needs something a section can't do, add a setting to the kit
section, with a test.

## Sharing is build-time only

The renderer blocks `include`, `render`, `section` and `sections`, and caps a
section file at 64 KB (`code/liquid.server.ts`). So a kit section is a
TypeScript object `{ markup, css, schema }`; `composeSection` joins it into
one file (markup, `{% stylesheet %}`, `{% schema %}`) and throws on a blocked
tag, a schema error, a file over 64 KB, or a stylesheet over 32 KB
(`MAX_CODE_CSS_BYTES` in `code/code-node.ts`). Shared CSS and markup are shared
by string composition (`BASE_CSS`, `snippets/`), not by Liquid tags.

The base styles are kept as `styles/base.ts` (a TS string), not `base.css` as the spec
says, because TS strings stay (see the spike below).

## Using it from a template

```
templates/<key>/
  index.ts     TemplateDefinition; builds pages with kitSections("<key>")
  theme.ts     tokens: colours, fonts, radius
  home.ts      the home composition: which kit sections, in what order, with what settings
  sections/    sections only this template has (rare)
  demo.ts      demo copy and photos
```

```ts
const section = kitSections("loaf");
section("hero", heroSection, { heading: "..." });  // instance id "loaf-hero"
```

## Spike: raw `.liquid` / `.css` imports (2026-12-13)

- vitest: `import x from "./a.liquid?raw"` works (checked).
- Next (dashboard, ecommerce): no raw loader or `turbopack.rules` is configured in either `next.config`; not tried.
- AI builder bundle: not tried.

Decision: **TS strings stay.** Switching to real files is a follow-up for the
owner, only if all three bundlers are shown to work.

## Header and footer

`sections/header.ts` (`bar`, `centered`, `minimal`), `sections/footer.ts`
(`columns`, `line`, `brand`) and `placeChrome(config, { header, footer })`.
Shared strings live in `snippets/` (`chrome.ts`, `icons.ts`, `i18n.ts`).

**The mark.** The storefront draws a header or footer around its tree
(`drawChrome` in `config/header.ts`): logo, burger menu, drop-downs, tools,
announcement bar, footer columns. A header that is one `code` element **and**
has `props.codePart === true` (`CODE_PART_PROP`) is drawn alone, and a code
footer gets only the Tallaby credit, plus the tools its source does not draw
itself. `placeChrome` sets the mark; without it the storefront would add a
second logo and menu.

### Spike (2026-12-13): what a code header or footer reaches

| Feature | Reachable from Liquid? | How |
|---|---|---|
| Logo | yes | `shop.logo` (image or null), else `shop.name` |
| Menu links | yes, flat | `menu.links` (store pages, home first); the section's own `link` blocks replace them |
| Burger menu | no platform burger for code | `<details>`/`<summary>` panel, no JS (`input` and `form` are removed by the cleaner) |
| Drop-down items | seller's F-134 settings: **no**; the look: yes | `props.chromeDesign` is not in the Liquid scope. The kit offers a categories drop-down from a `collection_list` setting |
| Footer columns (F-134) | seller's settings: **no**; the look: yes | Same: pages, contact, social, payments columns from `menu`/`shop` |
| Social links | yes | `shop.social` (platform, url, name, icon) |
| Payment methods | yes | `shop.payment_methods` (image, icon, name) |
| Contact | yes | `shop.phone`, `phone_url`, `email`, `email_url`, `whatsapp_url` |
| Search | yes | `{% store_element 'search' %}` (icon button when no placeholder) |
| Account | yes | `{% store_element 'account_button' %}` |
| Language switch | yes | `{% store_element 'language_switch' %}` (nothing in a one-language store) |
| Theme switch | yes | `{% store_element 'theme_switch' %}`; `codePartDraws` makes the storefront load the dark theme |
| App button (F-36) | yes | `{% store_element 'app_button' %}`; the storefront skips its own once the source has the tag |
| Cart count | yes | `<span data-tl-cart-count></span>` (empty until the runtime writes it) and `routes.cart_url` |
| Wishlist | yes | `<a href="{{ home }}/profile/wishlist">`, `home` from `routes.root_url` |
| Announcement bar | yes, twice | the section's own `announcement` setting; the seller's F-134 bar (`chromeDesign.bar.mode = "on"`) is still drawn above a code header |
| Sticky header | **no** | the section sits in its own wrapper, so `position: sticky` cannot stick across the page |
| Active menu link | no | `menu.links[].active` is always false (header is drawn once per site) |

Gaps to know about: the seller's **Header & footer page settings** (drop-down
items with brands, footer columns, phone menu groups, logo size, colours,
sticky) do not apply to a code header or footer; ROADMAP F-134d already lists
"drop-downs kept when converting to code". The kit gives sellers the same
layouts through its own settings and blocks instead. Brands are not in the
Liquid objects, so a brands drop-down is not possible.

Every element in `store_element` is printed once per section, so the burger
panel repeats only links; tools sit in `.hd__util` (a strip under the bar on
phones, in the bar on computers) and `.hd__tools` (search, cart, burger).

## Hero and collections

`heroSplit({ mediaSide })`, `heroFull()`, `heroEditorial()`, `collectionGrid({ columns })`
and `collectionRail()`. The three heroes share `snippets/hero-parts.ts` (settings, text,
picture, base CSS) and differ in composition: text and photo side by side, a full-bleed
photo under a dark scrim, or oversized type with a small framed photo.

Settings (all optional): `heading`, `line`, `button`, `link`, `image`, `image_tall` (phone crop, served
through `<picture>` under 700px), `image_alt`; collections take a `categories` `collection_list`.
An empty part is not drawn (no button without both text and link, no `<img>` without an image),
a hero with nothing set draws nothing, and a collection with 0 categories draws nothing.
`link` has no default: a cleared URL setting is restored to its default by the platform, so a
default would make the button impossible to hide. A theme binds the link.

### Settings that have no default (theme authors: bind them)

The platform resets a cleared `url` setting to its default, so a `url` setting with a
default can never be hidden. These have none, and the part they gate shows **only when the
theme (or the seller) sets them**:

- `link` of `heroSplit`, `heroFull`, `heroEditorial`: the hero button needs `button` text and `link`.
- `link` of `collectionGrid`, `collectionRail`: the "view all" anchor needs `button` text and `link`.
- `image`, `image_tall` (pickers, no default): no `<img>` without them.
- Header and footer: `announcement_link` and each link block's `url` also have none (their text hides with them).

Tests: `sections/hero-collections.test.ts` ("link binding") renders every new section bound and unbound.

### Contrast of the full hero

White text sits over a scrim that never drops below alpha 0.64 (`SCRIM_MIN_ALPHA`; 0.84 at the
bottom). Worst case, a pure white photo: the blended background is about #67 65 63, about 5.6:1
against white text (needs 4.5). The test pins the alpha and computes the ratio with `contrastRatio`.

The hero photo is `loading="eager"` with `decoding="async"`: the cleaner does not keep
`fetchpriority`, so that is as far as markup can go for the LCP image. Collection images are lazy.
Reveals are plain CSS keyframes inside `prefers-reduced-motion: no-preference`.
