# Premium Liquid themes and scroll motion: gap analysis and plan

- **Feature:** ROADMAP.md F-148 (owner request 2026-12-16).
- **Status:** **Plan only. Not approved.** No code, no migration. Every phase needs the owner's go, and the decisions in §9 need answers first.
- **Owner's words (2026-12-16):** "improve the templates/themes functionality to be same as Shopify, more advanced effects and animations, looks professional and premium, ability to make animation scroll-based, very advanced templates/themes system, take Shopify themes system as reference … all of our current and future templates will be in Liquid so we need to improve the liquid system and animations … analyze and find gaps … don't write code now, just analyze and plan."
- **Builds on:** F-143 (Liquid kit), F-146 (Liquid-only editor), F-147 (editor UX), F-117 (theme package; approved 2026-11-29, only P0 spikes done), F-88 (Theme › Motion), the motion v2 engine (`packages/store-sections/src/elements/motion.ts`, `scroll-engine.client.ts`), F-122 (theme store).
- **Reference:** Shopify Online Store 2.0 and its premium themes (Impact, Prestige, Focal, Be Yours) for the platform, and modern native web motion for effects: CSS scroll-driven animations, the View Transitions API and React `<ViewTransition>`. Shopify is an internal reference only and is never named to sellers (F-101 §11.8, memory "No Shopify in product copy").
- **Research basis:** code read on 2026-12-16 (three audits: the Liquid engine and kit, motion and the storefront runtime, the editor and the roadmap), plus `kit/README.md` and the F-117 spec. Code wins over this document (rule 1).

---

## 1. Summary

The Liquid **content** model is already good: 54 kit sections, 258 library presets, settings-only editing, a link picker, section style, version history and AI chat ops. Three things stop the themes from looking premium and working the way Shopify themes do:

1. **Motion is cut off from Liquid.** The platform has a strong motion engine (reveals, word reveal, wipe, parallax, scroll zoom, fade-exit, scrub, a pinned horizontal row, sticky steps, count-up), but only for **tree** sections. Kit sections:
   - get no scroll reveal (the code wrapper has no `data-reveal`);
   - ignore Theme › Motion (speed, intensity, default animation, off);
   - use their own load-time keyframes that finish before the shopper scrolls to them;
   - lose scroll-effect attributes to the cleaner (it allows only `data-sf-scroll="progress"`);
   - start the hero text at `opacity: 0`, a risk for the page's largest paint (LCP).

   So the move to Liquid made templates *less* animated than the trees they replace.
2. **The theme engine is one-file-per-section with frozen copies.** The renderer blocks `render`, `section` and `content_for`; there are no snippets, theme blocks, nested blocks, section groups, colour schemes or theme settings schema. Only `page` and `product` page kinds exist. The product page, header and footer are still trees. Every store keeps a frozen copy of each section's code, so a kit fix or a new effect reaches new inserts only, and themes can never be updated.
3. **There is no theme entity.** Each store has one site, a template apply overwrites drafts (with one undo), and there is no theme library, no draft theme to prepare before publishing, and no update path (F-117 D7/D9 unbuilt).

The plan has three tracks that can run in parallel, plus a premium theme line that uses them:

- **Track M, Motion:** a Liquid motion contract on the existing engine, a scroll-progress variable that theme CSS can drive, a section "Motion" settings group, page transitions, and lazy heavy effects.
- **Track L, Liquid engine and schema:** platform snippets through `render`, images, objects, theme and nested blocks, `visible_if`, new setting types, colour schemes, a theme settings schema, section groups, every page type templatable, and a Liquid product page.
- **Track T, Theme platform:** a theme library, store data that references a versioned theme instead of copying its code, theme updates, and tooling (a theme check, motion and performance budgets).
- **Track P, Premium themes:** 3–5 flagship themes built on the above, with animated gallery previews.

---

## 2. Where we stand against Shopify OS 2.0

| Area | Shopify OS 2.0 | Tallaby today (code, 2026-12-16) | Gap |
|---|---|---|---|
| Theme as an entity | Theme library: 1 live and up to 20 unpublished; duplicate, preview, publish | One site per store; apply overwrites drafts, one undo | **Big** (F-117 D7 unbuilt) |
| Code vs settings | Theme code + `settings_data.json` + JSON templates; updates keep settings | Section code copied into every store with its values | **Big**: no updates, kit fixes don't reach stores |
| Theme updates | New version installed as a copy, settings migrated | `template_installs.templateVersion` recorded, unused | **Big** |
| Page templates | JSON templates for index, product, collection, search, cart, blog, article, page, 404, account; alternate templates per product or collection | `page` and one `product` (still a tree); collection, search, cart, blog and 404 are fixed routes | **Big** |
| Section groups | `header-group`, `footer-group`, custom groups | One header section, one footer section; sticky header impossible from Liquid (own wrapper) | Medium |
| Blocks | Section blocks, theme blocks (`blocks/*.liquid`), nested blocks, static blocks (`content_for 'block'`), `@app` blocks | One level of section blocks | **Big** |
| Snippets / reuse | `render` snippets, `layout/theme.liquid` | `render`, `include` and `section` blocked; sharing is by TypeScript string composition at build time | **Big** |
| Setting types | ~35 types incl. `font_picker`, `color_scheme`, `link_list`, `page`, `blog`, `video`, `metaobject`, `html`, `liquid` | 24 types; none of those | Medium |
| Conditional settings | `visible_if` | None | Medium |
| Dynamic sources | Connect a setting to a metafield | None (no metafields) | Medium (needs custom fields) |
| Global settings | Theme's own `settings_schema.json` (colour schemes, buttons, cards, inputs, badges, drawers, cart) | Fixed platform schema: ~8 colours, fonts, radius, width, product stage, motion | **Big** for premium look |
| Colour schemes | N named schemes, each section picks one | `section_tone` default/alt/dark only | Medium |
| Locales | `locales/*.json`, `t` filter | Per-setting `{ar, en}` values; ~25 fixed `t` keys | Small (our per-setting model is fine) |
| Objects | `cart`, `customer`, `collections`, `all_products`, `linklists`, `search`, `paginate`, `recommendations`, `request.path`, metafields | `section`, `block`, `product` (in lists or the product page), `collection`, `shop`, flat `menu.links` (active always false), `request`, `routes`, `settings`, `localization`; variants without options; no description | **Big** for the product page and menus |
| Images | `image_url: width:`, `image_tag` widths, sizes, `fetchpriority`, preload | `image_url` ignores width; host adds `srcset` to `<img>` only; `fetchpriority` stripped; `<source>` discouraged | Medium (LCP) |
| Interactivity | Theme JS + web components (variant picker, cart drawer, predictive search, tabs, modals) | Fixed data-attribute runtime: add to cart, carousel, popup, before/after, hotspots, count-up, steps, toggle; no tabs, drawer, variant picker or quantity | **Big** for the product page |
| Tooling | Theme Check, CLI, GitHub sync, theme store review | Save-time checks + vitest guards; no linter, no CLI | Medium |
| Motion | Theme JS; premium themes ship reveals, parallax, split text, pinned scroll, hover swaps, page transitions | Strong engine for trees, almost nothing for Liquid (§1) | **Big** |

**Where we are already ahead** (keep these): settings-only editing with AI chat ops, bilingual settings with RTL built in, library presets with pinned ids, the link picker, niche packs that fill a theme through `bind`, the pre-publish check, a cleaner and CSS scoper that make Liquid safe without review, and a 6 KB motion runtime that respects reduced motion.

---

## 3. Track M: motion

### 3.1 Principles (proposed; they replace parts of the current rules, see §9 D-1)

1. **Motion explains.** It shows order, focus and change, never decoration for its own sake.
2. **Native first.** CSS scroll-driven animations (`animation-timeline: view() | scroll()`) and the View Transitions API do the work. A small JS fallback covers browsers without them. No GSAP or Lenis (the ESLint ban stays).
3. **Opacity, transform, clip-path and filter only** (filter only for a short blur-in). Never layout properties.
4. **The first screen is never hidden.** The hero's heading, line, button and first photo are visible at first paint. Motion on the hero is decoration after paint (a photo's drift, a mask over a visible image, a scroll-out).
5. **Reduced motion means none.** Everything sits inside `prefers-reduced-motion: no-preference`, and the store setting "Motion: off" wins over every section.
6. **Budgets:** core runtime ≤ 8 KB gzip (today 6 KB). Heavy effects load only on a page with a section that uses them. CLS 0 from motion. No main-thread scroll work where the browser can run it on the compositor.
7. **Themes declare, the platform runs.** A theme or section picks motion through settings, attributes and its own scoped CSS. It never ships JavaScript (rule 9 unchanged).

### 3.2 Gaps to fix (from the audit)

| # | Gap | Fix |
|---|---|---|
| M-G1 | Kit sections get no scroll reveal; `data-reveal` never reaches the code wrapper | Motion contract (§3.3) + section motion settings (§3.4) |
| M-G2 | Kit keyframes (`hr-rise`, `*-rise`, `nl-rise`) run at load and ignore Theme › Motion | Delete them; move kit sections onto the contract |
| M-G3 | Kit hero text starts at `opacity: 0` | Remove; hero copy visible at paint (principle 4) |
| M-G4 | Cleaner strips every scroll effect except `progress` | Allow-list the contract's attributes (§3.3) |
| M-G5 | Scrub and the horizontal pinned row have no fallback (Firefox, older Safari) | `--tl-progress` fallback in the scroll engine (§3.3 B) |
| M-G6 | No per-block motion | `motion` setting on blocks that need it (cards, tiles, slides) |
| M-G7 | The editor canvas never runs scroll motion | "Play motion" preview mode in the editor (§3.6) |
| M-G8 | Docs drift: `section-rules.md` §6 says "no parallax, no counting" while v2 built them; tokens in docs ≠ code | Rewrite the motion rules once D-1 is decided |
| M-G9 | All 83 templates set only `reveal: true, hoverZoom: false` | Each theme sets a motion level (§3.5) |

### 3.3 The Liquid motion contract

Three layers, from simplest to most powerful. All three are safe: they are attributes and CSS that the cleaner and scoper already know how to check.

**A. Declarative attributes (most sections use only these).** The kit writes them; the runtime and `MOTION_CSS` act on them.

| Attribute | Values | Does |
|---|---|---|
| `data-tl-reveal` | `fade`, `rise`, `blur-in`, `scale-in`, `slide-start`, `slide-end`, `mask-up`, `mask-start`, `mask-circle`, `curtain` (image), `words`, `lines` | Entrance when it scrolls into view, once |
| `data-tl-stagger` | `items` (children in turn), number of ms (40–160) | Children enter one after another |
| `data-tl-scroll` | `parallax`, `parallax-slow`, `zoom-out`, `zoom-in`, `fade-exit`, `scrub`, `pin`, `horizontal`, `progress`, `highlight` (text fills in as it scrolls), `sticky-stack` (cards stack while scrolling) | Linked to scroll position |
| `data-tl-depth` | `-2 … 2` | Layer speed inside a `parallax` group (multi-layer parallax) |
| `data-tl-hover` | `swap` (second photo), `lift`, `zoom`, `tilt` (3D tilt, pointer devices only), `magnet` (buttons, pointer only) | Hover and press |
| `data-tl-marquee` | `slow`, `normal`, `fast`, `scroll` (speed follows scroll velocity) | Continuous strip, pauses on hover and off-screen |
| `data-tl-count` | (existing `data-sf-count*`, renamed alias) | Count-up |
| `data-tl-video` | `scrub` (video time follows scroll; lazy module), `ambient` (muted loop, plays only in view) | Video on scroll |

Names are new `tl-` aliases. The existing `data-sf-*` names keep working for trees and stored sections (no breaking change, rule 3).

**B. A scroll-progress variable (the power tool).** Every section with `data-tl-scroll` or `data-tl-progress` gets live CSS custom properties:

- `--tl-progress`: 0 → 1 while the section crosses the screen;
- `--tl-enter`: 0 → 1 while it comes in;
- `--tl-exit`: 0 → 1 while it leaves;
- `--tl-pin`: 0 → 1 while it is pinned.

Where the browser supports scroll timelines, they come from a registered `@property` animated by `animation-timeline: view()`, so they run on the compositor with zero JS. Elsewhere, the existing scroll engine sets them in its single rAF loop. A theme can then write **any scroll-linked effect in plain scoped CSS**, for example `transform: translateY(calc((1 - var(--tl-enter)) * 40px)); opacity: var(--tl-enter);`, without JavaScript and without a new platform release. This is what makes Track P's cinematic themes possible.

The scoper must allow `animation-timeline`, `animation-range`, `view-timeline-*`, `scroll-timeline-*` and `timeline-scope` (scoped names, like keyframes today), and `@property` only for the `--tl-*` names, which the platform registers once.

**C. Pinned storytelling (scenes).** `data-tl-scroll="pin"` with `data-tl-length="200vh"` (100–400vh) pins the section's inner frame while the page scrolls the given length, and drives `--tl-pin`. Child "scenes" (`data-tl-scene="1..6"`) get `--tl-scene-progress` and an `is-active` state, so a theme can build Apple-style product stories (photo swaps, text crossfades, scale-ins) in CSS. This generalises today's sticky steps (`data-sf-steps`), which stay as they are.

Rules for the cleaner (`code-actions.ts`, `sanitize-code.ts`): exact allow-lists of names and values, numeric ranges clamped, no attribute that names a script, function or URL.

### 3.4 Section and block settings (Shopify-style, auto-added)

`composeSection` already adds a "Section style" group (F-147b). Add a **"Motion"** group the same way (`section-motion.ts`), defaults = the theme's motion level, so a store sees no change until a seller touches it:

- `motion_entrance`: Theme default / None / Fade / Rise / Blur / Scale / Mask / Words (heading only);
- `motion_stagger`: on/off;
- `motion_scroll`: None / Parallax photo / Zoom photo / Fade on exit / Pin and play (only on sections that declare support through a `motion` capability list in `KitSection`, so a select never offers an effect the section can't draw);
- `motion_speed`: Theme default / Slow / Normal / Fast.

Blocks that are cards, tiles or slides get one `motion` select. The theme-wide Theme › Motion panel keeps its master switch, speed, intensity and default, and gains **Motion level** (§3.5). These are new setting ids; `section-style.test.ts`-style guards pin them.

### 3.5 Motion levels per theme

A theme sets one level; the seller can change it in Theme › Motion.

| Level | For | What moves |
|---|---|---|
| **Calm** | Today's rule ("one orchestrated hero moment plus reveals") | Fades and rises, card hover, hero photo drift |
| **Refined** (proposed default for new themes) | Most premium stores | Calm + masks and curtains on photos, word reveals on big headings, second-photo hover swap, parallax on photo bands, marquee, count-up, page transitions |
| **Cinematic** | Flagship and landing themes | Refined + pinned scenes, horizontal scroll galleries, scroll-scrubbed video, sticky card stacks, multi-layer parallax, scroll-velocity marquee, 3D tilt and magnetic buttons on pointer devices |

The level caps what sections may use; it never forces effects onto a section.

### 3.6 Page-level motion

- **Page transitions** with React `<ViewTransition>` (works in our Next.js App Router with no config; `node_modules/next/dist/docs/app/guides/view-transitions.md`):
  - the product card photo morphs into the product page's main photo (`view-transition-name` from the product id);
  - a crossfade between store pages;
  - a slide for drawers.

  Browsers without support just navigate. These are storefront-shell changes, not theme JS. A theme turns them on with a theme setting `page_transitions`.
- **Image loading:** a blur-up or dominant-colour placeholder from the host's image pipeline, and a fade-in once loaded. No layout shift.
- **Smooth scrolling:** no scroll hijacking (Lenis stays banned). CSS `scroll-behavior: smooth` for anchors only.
- **Cart:** the "added to cart" feedback flies the photo to the cart icon (`<ViewTransition>` or WAAPI in the runtime), and the count bumps.

### 3.7 Heavy effects: lazy modules

The core runtime stays small. These load as separate chunks only when a section on the page uses them: `video-scrub` (needs an all-keyframe MP4 made at upload; see the 0203 video path), `image-sequence` (canvas, capped at 120 frames and 6 MB), `tilt-magnet` (pointer devices only), and `lottie-lite` (optional, after D-5). Each has its own size test.

### 3.8 Editor support

- **Play motion:** a canvas toggle that runs the real runtime in the iframe, so sellers see reveals and can scroll through pinned scenes. Today the canvas never runs it.
- **Replay this section** (exists for trees through WAAPI) for Liquid sections.
- **Motion badge** on sections in the layers panel, and a performance hint when a page has more than one pinned scene or more than two heavy modules.

### 3.9 Motion tests

- Reduced motion: every effect is a no-op (jsdom + Playwright).
- Hero visible at first paint on every theme (Playwright: computed opacity 1 before any script).
- CLS from motion = 0 on every theme home (Playwright layout-shift observer).
- Runtime size budgets (extend `motion-size.test.ts`).
- RTL: slide and mask directions flip.
- Arabic: `words` never splits letters, and `lines` splits on line boxes only (no letter split for Arabic, ever).

---

## 4. Track L: the Liquid engine and schema

Ordered by value. Each item is backward compatible: stored sections keep rendering byte for byte.

### L1. Platform snippets through `render` (unblocks reuse and updates)

Allow `{% render 'tl/<name>' %}` for **read-only, versioned Tallaby snippets** only: `product-card`, `price`, `image` (responsive), `button`, `icon`, `rating`, `badge`, `heading`, `media` (image, video or ambient video). Snippets live in code (`kit/snippets/*.liquid` as strings), are referenced by name and version (`tl/product-card@2`), and render in an isolated scope like Shopify's `render`. Seller and theme files can't define snippets yet (that comes with L8).

- Cuts most of the 64 KB pressure, since a section no longer inlines the card.
- A card fix reaches every store that uses `@latest`, if the owner picks that in D-3. Otherwise the version is pinned and updated through Track T.

### L2. Images and LCP

- `image_url: width: 800` and `crop` really resize (F-101d TODO).
- `image_tag` with `widths`, `sizes`, `loading`, `fetchpriority` (allowed only on the first section of a page) and `preload: true` (emits a `<link rel=preload>` for the first section's image).
- Allow `<picture>/<source>` once the host resizes `srcset` on `<source>` (today discouraged).
- Focal point per image (`image.focal`), so `object-position` follows it on every crop.

### L3. Objects

- `product`: `description`, `options` and `options_with_values` (names, values, swatches), `selected_or_first_available_variant`, `media` (images and videos), `tags`, `type`/category, `url`.
- `collections['handle']` and `all_products['handle']`: lazy, with a per-render budget (F-117 §10.4).
- `linklists` / `menus` with nesting and a working `active` / `child_active`.
- `cart` (item count, total, items for a drawer), a minimal `customer` (signed in, first name), `request.path` and `canonical_url`.
- `recommendations` (related and complementary products for the current product).
- `search` and `paginate` for the collection and search templates (L6).
- Later: metafields, once custom fields exist (D-6).

### L4. Blocks: theme blocks, nesting and static blocks

- **Theme blocks:** `blocks/*.liquid` in the kit (heading, text, button, image, product card, icon row, group, columns, spacer, video), usable in any section that accepts `@theme`.
- **Nesting** up to 4 levels (`group` and `columns` hold blocks), editable in the inspector as a tree.
- **Static blocks** through `{% content_for 'block', type: …, id: … %}`, so a section can fix a block's place while its settings stay editable.
- `limit` per block type.
- This is the change that turns the kit from "fixed sections with options" into Shopify-like composable sections. The 258 presets keep working, because a preset is settings + blocks.

### L5. Schema power

- `visible_if` on settings (e.g. show "Overlay opacity" only when the layout is "full photo"). The inspector hides; the renderer ignores.
- `enabled_on` / `disabled_on` (page kinds and groups).
- New setting types:
  - `font_picker` (curated list, Arabic-capable);
  - `color_scheme` and `color_scheme_group`;
  - `link_list` (menu);
  - `page`;
  - `blog` and `article`;
  - `video` (uploaded MP4, the products bucket's video path);
  - `image_picker` with focal point;
  - `icon` (from our icon set);
  - `motion` (§3.4).
- `html` and `liquid` setting types stay out (rule 9).

### L6. Every page kind is a template

Add page kinds `collection`, `search`, `cart`, `blog`, `article`, `not-found` and `account-start`. Each comes with a "main" Tallaby section (`@tallaby/main-collection` …) that holds the logic (filters, sort, pagination, cart lines) and exposes settings and blocks, as Shopify's `main-*` sections do. Sellers and themes add any other sections around it.

**Alternate templates:** `product.<name>` and `collection.<name>`, picked per product or category in the dashboard (a new nullable column each; migration in Track T).

Checkout stays a Tallaby page styled only by tokens (F-117 D8).

### L7. The Liquid product page (F-143h)

The order matters because buying must never break:

1. L3 product options.
2. A `product_buy` store element: options as buttons, dropdown or swatches; quantity with the minimum order; customer fields and uploads; pre-order, bundle and digital lines; add to cart; buy now; the sticky buy bar. It is drawn by the same React component as today's tree buy box, so no selling feature is lost.
3. A `product_reviews` element and `product_questions`.
4. Gallery runtime: thumbnails, zoom, swipe, video, and a variant image switch.
5. A kit `main-product` section with blocks (title, price, buy, description, tabs, size chart, perks, share, complementary products), where each block can be reordered or removed.
6. Golden tests: every product kind (simple, options, pre-order, bundle, digital, customer fields) can be bought from a Liquid product page.

### L8. Section groups, layout and chrome

- `header-group` (announcement bar + header + optional promo strip) and `footer-group`, each a list of sections.
- A platform wrapper gives the header group `position: sticky` with options transparent-over-hero, hide-on-scroll-down and shrink. This fixes the "sticky impossible" gap.
- F-134 Header & footer page settings reach Liquid chrome through `linklists`, logo size and the header group settings (F-143i).
- Later, with Track T: theme-defined snippets and `layout/theme.liquid` (head, fonts, global CSS).

### L9. Interactivity runtime (web components, no seller JS)

Build F-117 §14.3 as first-party custom elements, wrapping the existing runtimes where they exist:

- `tl-tabs`, `tl-drawer` (cart, menu, filters), `tl-modal`;
- `tl-product-form`, `tl-variant-picker`, `tl-quantity`;
- `tl-gallery` (zoom, swipe), `tl-predictive-search`, `tl-cart-drawer`, `tl-collection-filters`;
- `tl-countdown`, `tl-carousel`, `tl-before-after`, `tl-hotspots`.

The cleaner gets a theme profile that allows exactly these tags and their listed attributes. They have built-in accessibility (focus trap, ARIA) and RTL. Today's `data-tl-*` attributes keep working.

### L10. Theme settings schema and colour schemes

A theme declares its own global settings: colour schemes (4–8, each with background, text, accent, button, button text, border and card), typography (font pickers, scale, heading case/weight; Latin only for case), buttons (shape, fill, border, shadow, hover), cards (style, ratio, radius, shadow), inputs, badges, drawers, the cart type (page or drawer), page width, and motion level. The Brand panel draws these controls from the theme's schema instead of the fixed platform form; today's fields become the default schema, so existing stores are unchanged.

Store-wide custom CSS (scoped to the store root, size-capped) comes with it.

---

## 5. Track T: the theme platform

This is the F-117 plan, trimmed to what Liquid-only needs now that trees are frozen (no tree wrapping at the core; trees stay on today's path).

### T1. Reference, don't copy

A store's section instance stores `{ type: "kit:hero-split", version: 3, settings, blocks }` instead of the full Liquid file. The code lives in the codebase (immutable, versioned per kit section and snippet). Rendering resolves `type@version`.

- Existing stored copies keep rendering as they do now (the `source` tag already records `liquid:<entry>@<hash>`; when the hash matches a known kit version, a background job may switch the instance to a reference with no visual change, golden-tested).
- This keeps the owner's rule "a code change never alters an existing site": versions are immutable, and moving to a new version is an explicit update (T3).
- Sellers who edited the code of a section keep a copy (a "custom" section), like today.

### T2. Theme library

Per store: 1 live theme + up to 10 drafts, as F-117 D7.

- Template apply installs **a new draft theme** instead of overwriting the drafts.
- The seller customises it, previews it with a shareable link valid for 7 days, and publishes. Publish is atomic, and rollback is one click.
- Data: a `store_themes` table (id, store, name, theme key, theme version, role live/draft, settings jsonb, timestamps) and page templates per theme. Migration needed (see D-2). Stores move in with no visual change: their current site becomes their live theme.

### T3. Theme updates

When a theme gets a new version, the store sees "Update available". The update arrives as a new draft theme with the store's settings, templates and content carried over. Section and setting migrations are written by the theme author (`migrate(v3 → v4)` functions, tested), and conflicts are shown before publish (F-117 D9).

### T4. Theme check (lint)

Theme check runs in the IDE, in CI scripts and before the theme store accepts a theme. It covers:

- **Schema:** unused or missing settings, defaults present, translations in both languages, `visible_if` targets exist.
- **Accessibility:** alt text, heading order (one `h1`), contrast against each colour scheme, focus styles, tap target size.
- **Performance:** LCP image eager with a priority hint, everything else lazy; no more than one pinned scene per page; heavy module count; CSS size.
- **Motion:** hero copy visible at paint; only allowed properties animated; reduced-motion safe.
- **RTL:** logical properties only, no letter-spacing or uppercase on Arabic.
- **Rules:** no offer copy (`no-discounts.ts`), no fake facts.

### T5. Developer path (later)

ZIP import and export, then `@tallaby/cli` (`theme dev/push/pull/check`) and GitHub sync, then outside designers on themes.tallaby.com (F-122d–h, F-117 P8–P10). Theme JavaScript stays behind F-117 §17.3's isolation work and is not part of this plan.

---

## 6. Track P: premium themes

### 6.1 What "premium" means here (a checklist every new theme passes)

- **Type:** a real type scale with fluid sizes (`clamp`), large display headings, tight line-height on headings, generous body leading, Arabic and Latin pairs chosen together.
- **Layout:** an editorial grid with asymmetric layouts, full-bleed bands, consistent spacing rhythm from tokens, and no more than three container widths.
- **Art direction:** one photo treatment per theme (ratio, crop, radius, frame or bleed), and a product stage so packshots share a frame.
- **Colour:** 4–6 colour schemes built from one palette, used to pace the page (light, tint, dark, brand).
- **Motion:** one motion level and one language (the same easing, durations and entrance type family across the theme), with one signature moment (a pinned story, a curtain hero, a horizontal lookbook).
- **Micro-interactions:** hover photo swap, a button fill on hover, the add-to-cart fly, a quantity bump, focus rings.
- **Speed:** mobile Lighthouse performance ≥ 90 and CLS < 0.05 on the demo home, checked by script.
- **Quality bar from the store-templates skill** stays (mobile first, RTL, no fake facts, no offers, one products grid, ≤ 9 sections).

### 6.2 Flagship themes (proposal)

Three to five themes that show the platform off, each with its own signature:

| Working name | For | Signature |
|---|---|---|
| Atelier Noir | Fashion, luxury | Curtain-reveal hero, pinned lookbook scenes, horizontal collection scroll |
| Lumen | Beauty, skincare | Ingredient story pinned with scroll-scrubbed product video, soft blur-ins |
| Kinetic | Electronics, sports | Big type that fills on scroll, sticky card stack of features, 3D tilt cards |
| Bayt | Home, furniture | Multi-layer parallax rooms, shoppable hotspots that pop in |
| Souk | Food, bakery, general | Warm Refined level, velocity marquee, count-up stats |

Names are placeholders until the copywriter skill checks them, and none may clash with the kit's labels (`kit/README.md`, "theme's Arabic name" check).

### 6.3 Gallery

Card screenshots become short **scroll videos** (6–8 s MP4/WebM, muted, played on hover, poster = today's shot), made by extending `template-shots.mjs` with Playwright video. That way sellers see the motion before they pick.

### 6.4 Existing ~83 niche templates

They gain the motion contract automatically when Track M lands (their kit sections move onto it), at the **Calm** level, so they look exactly as approved but now reveal on scroll. Moving each to Refined is a per-template choice, re-shot as rule 17 requires.

---

## 7. Phases

| Phase | Content | Depends on | Size (engineer-weeks, rough) | Migration |
|---|---|---|---|---|
| **M1 Motion contract** | §3.3 A + B, cleaner and scoper allow-lists, kit sections moved off their load-time keyframes, hero visible at paint, section Motion group (§3.4), motion levels (§3.5), docs rewrite (M-G8), tests (§3.9) | D-1 | 3–4 | none |
| **M2 Scenes and page motion** | Pinned scenes (§3.3 C), sticky stack, highlight text, horizontal fallback, `<ViewTransition>` page and card→product morph, add-to-cart fly, editor Play motion (§3.8) | M1 | 3–4 | none |
| **M3 Heavy effects** | Lazy modules: video scrub (all-keyframe encode at upload), ambient video, image sequence, tilt and magnet | M2, D-5 | 2–3 | maybe (video variant column) |
| **L-A Engine core** | L1 platform snippets, L2 images, L3 objects (options, menus, cart, recommendations), L5 `visible_if` + new setting types | — | 4–5 | none |
| **L-B Blocks and settings** | L4 theme, nested and static blocks; L10 theme settings schema + colour schemes; store custom CSS | L-A | 4–5 | none (settings in jsonb) |
| **L-C Pages and product** | L6 page kinds + main sections + alternate templates; L7 Liquid product page; L8 section groups + sticky header + F-143i; L9 web components | L-A, L-B | 7–9 | yes (alternate template columns) |
| **T-A Theme platform** | T1 reference-not-copy, T2 theme library, T4 theme check | L-A (snippet versioning), D-2, D-3 | 5–7 | yes (`store_themes`) |
| **T-B Updates and dev path** | T3 updates with migrations; ZIP; later CLI | T-A | 3–4 (+ later) | — |
| **P Premium themes** | §6: checklist into the store-templates skill, 3–5 flagship themes, scroll-video gallery | M1 for the first theme; M2 and L-C for the full set | 2 per theme | none |

**Suggested order:** M1 → (M2 ∥ L-A) → P first flagship theme → L-B → L-C → T-A → T-B → M3 and the rest of P.

M1 is first because it fixes a regression (Liquid templates move less than the trees they replace), is low risk (no migration, no change to stored sections' HTML when the motion setting is at its default), and is the most visible win.

Every phase:

- ships behind a platform switch;
- updates `ROADMAP.md` §6 and §7 (rule 19);
- runs `pnpm lint`, `pnpm typecheck` and `pnpm test` (rule 15);
- updates its docs.tallaby.com pages in both languages (rule 22) and its changelog entry when live (rule 24);
- re-shoots card pictures for any template whose look changes (rule 17).

---

## 8. Risks

| Risk | Control |
|---|---|
| Motion hurts speed or LCP | Principles 4 and 6, the hero-at-paint and CLS tests, lazy modules, theme check budgets |
| Motion annoys shoppers or hurts conversion | Motion levels with Calm as the existing templates' level; never on the buy box, cart, checkout, forms or popups (kept from `section-rules.md`); reduced motion honoured |
| Safety of new Liquid power (`render`, new objects, attributes) | Platform-owned snippets only; exact allow-lists; render budgets (F-117 §10.4); the cleaner stays the boundary; xss and DoS corpora extended |
| Breaking stored sections | New attribute and setting names are additive; old `data-sf-*` stay; golden byte-for-byte tests on stored sections at default settings |
| Two editing models forever (trees and Liquid) | Out of scope here; T1's background switch only touches Liquid instances whose hash matches |
| Product page regression | L7 golden buy tests for every product kind before any template ships a Liquid product page |
| Scope (this is a large program) | Phases are independent and each ships value; M1 alone fixes the visible problem |

---

## 9. Decisions the owner needs to make

| # | Question | Options | Recommendation |
|---|---|---|---|
| **D-1** | Motion rules today say "one hero moment, nothing else moves; no parallax, marquee or wipe in templates" (`template-rules.md` §151/164, `section-rules.md` §6, store-templates skill). Replace them with motion levels? | (a) keep Calm only; (b) levels Calm / Refined / Cinematic, Refined default for new themes; (c) Cinematic everywhere | **(b)**: existing templates stay Calm (no visual change), new and flagship themes get more |
| **D-2** | Build the theme library and "reference, don't copy" (T1/T2)? Needs a migration and moves every store's site into a live theme | (a) yes, after M1 and L-A; (b) later; (c) no, keep copies | **(a)**: without it, no theme can ever be updated and every kit fix reaches new inserts only |
| **D-3** | Platform snippets (`tl/product-card`): pinned version per store (updates by the seller) or always latest (fixes reach every store at once)? | pinned / latest / latest for bug fixes only | **Pinned**, with "Update available": it keeps the rule that a code change never alters a live site |
| **D-4** | Turn on page transitions (product photo morph) for every store, or only for themes that opt in? | all / opt-in | **Opt-in per theme setting**, on in the flagship themes |
| **D-5** | Allow heavier effects: scroll-scrubbed video (needs an extra encode per uploaded video), image sequences, Lottie? | all / video only / none | **Video scrub and ambient video** (M3), no Lottie for now |
| **D-6** | Dynamic sources need product custom fields (metafields). Plan that feature? | now / later | **Later**, after L-C; note it in intake |
| **D-7** | Flagship themes: how many, and which niches first? | 3 / 5 | **3 first** (fashion, beauty, electronics), then 2 |
| **D-8** | Animated gallery previews (scroll videos on the theme cards) | yes / no | **Yes** |

---

### 9.1 Owner answers (2026-12-16)

- **D-1:** motion levels apply to **new templates only**; current templates stay exactly as they are. The motion **system itself** must get stronger. So every new section motion setting defaults to today's output (byte for byte, like F-147b's section style), and only new themes set a level.
- **D-8:** no animated gallery cards; keep today's screenshots. §6.3 is dropped.
- **"Go":** start with M1. D-2 … D-7 stay open until their phases.

### 9.2 Lead decision at M1 start (naming)

The engine already reads `data-reveal`, `data-reveal-step`, `data-sf-scroll`, `data-sf-frame` and `data-sf-swap`, and `data-reveal` already passes the cleaner. Inventing `data-tl-reveal`/`data-tl-scroll` aliases (§3.3 A) would duplicate `MOTION_CSS` for no gain. **M1 uses the engine's names:**

- the cleaner's allow-list (`CODE_MARKS`) opens the scroll and hover marks with exact values;
- one new scope mark, `data-tl-motion="2"`, which code may write, does what the reserved `data-sf-mv="2"` does for trees;
- new effects are new values of those same attributes, so trees could use them too.

§3.3's table stays as the list of *effects* to build; the attribute names follow this section.

## 10. Log

- 2026-12-16: analysis and plan written from three code audits (Liquid engine and kit; motion and storefront runtime; editor, templates and roadmap) and the F-117 spec. No code, no migration. Waiting for the owner's decisions (§9).
- 2026-12-16: owner answered D-1 (levels for new templates only) and D-8 (no animated cards) and said "go". M1 built: engine 32cffa18e, kit ef1d8dcea, docs fb05f3fff (ROADMAP F-148a). M-G1–M-G4, M-G6, M-G8, M-G9 addressed; M-G5 (scrub/horizontal fallback) and M-G7 (editor Play motion) move to M2.
