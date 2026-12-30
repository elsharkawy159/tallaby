# Theme folder structure: Vondera compared with Tallaby, and the plan

Owner request, 2026-12-30. Status: **analysis only, nothing built.** Part of ROADMAP.md F-148 (e, f, g), F-143h and F-143i.
Read in the owner's Chrome, looking only (theme "Signal", store "Testing web"). These notes describe the structure; no Vondera code, text or icon is to be copied.

## 1. Vondera's theme: 92 files in 7 folders

| Folder | Files | What it does |
| --- | --- | --- |
| `assets` | 4 | `base.css`, `design.css`, `kit.css`, `theme.js` |
| `config` | 2 | `settings_schema.json` (which theme settings exist), `settings_data.json` (their current values, and presets) |
| `layout` | 2 | `theme.liquid` (the frame of every page), `password.liquid` |
| `locales` | 2 | `ar.json`, `en.default.json`: fixed words such as "Add to cart" |
| `sections` | 47 | 45 Liquid files, plus `header-group.json` and `footer-group.json` |
| `snippets` | 19 | Small shared parts: price, product card, gallery, variant picker, icon, pagination … |
| `templates` | 16 | One JSON list per page, 4 of them in `customers/` |

**Pages in `templates`:** index, product, collection, list-collections, search, cart, page, page.contact, blog, article, 404, password; `customers/`: account, login, register, reset_password. Checkout has no file.

**Sections**
- Main part of a page (14): `main-` 404, account, article, blog, cart, collection, list-collections, login, page, password, product, register, reset-password, search.
- Free sections and shop parts (29): announcement-bar, bento, cart-drawer, cart-upsell, collection-list, collection-tabs, contact-form, countdown, custom-liquid, divider, faq, featured-collection, featured-products, hero-split, highlights, image-banner, image-with-text, logo-list, marquee, multicolumn, newsletter, product-recommendations, quick-view, recently-viewed, rich-text, shop-the-look, slideshow, testimonials, video.
- Header and footer (2), and their two group files.

**How it fits together**
1. `layout/theme.liquid` loads the CSS and script, then draws header group, page, footer group and, if chosen, the cart drawer.
2. A page file only lists sections: type, settings, blocks and order. **One section file serves many pages**; the values live in the page file.
3. `main-product` is a list of blocks (title, price, options, buy buttons, stock, description, tabs, popup, icons), so each can be moved or removed.
4. Theme settings hold colours, fonts, text scale, page width, corners, card shape and cart type (page or drawer).
5. Header group = announcement bar + header, with settings for sticky, logo height and place, menu style, account and language.

**Around it:** themes can be duplicated, renamed, uploaded and updated to a new version. Its code editor on the live theme changes the store at every save; ours saves to a draft, which is safer and should stay.

## 2. Tallaby today (measured 2026-12-30)

- **121 templates** in the catalogue, and **48 more theme folders** outside it (mostly flagship themes waiting for release).
- The 121 hold **1,998 page sections: 1,148 Liquid (57%), 850 still old element trees.**

| Still not Liquid | Count | Pattern |
| --- | --- | --- |
| Product page | 484 | 4 in each of the 121, all from one shared builder (`_product-page.ts`) |
| Home: best sellers and category rows | 246 | About 2 in each |
| Contact form | 120 | 1 in each except one |
| Header and footer | 7 templates | tallaby-classic, yasmin, noura, dafa, mihna, jouri, khodra |

The leftovers repeat, so shared Liquid sections replace most of them; it isn't 850 separate rebuilds.

**Fixed pages (no theme file at all):** all products/category, search, cart, blog, post, 404, sign-in and account.

| Vondera | Ours | Gap |
| --- | --- | --- |
| `templates/*.json` | `index`, `product`, `page.<slug>` | The other pages |
| `sections/` once, used by many pages | A separate copy for each place | One file, many uses |
| `header-group`, `footer-group` | Header and footer only | Groups, sticky header, F-134 settings (F-143i) |
| `snippets/` (19) | `product-card` only | Shared snippets with `render` |
| `config/` schema + data | One `theme.json` | Split in two, theme-defined settings |
| `layout/theme.liquid` | None | New, limited (section 3) |
| `locales/` | None; words are fixed by us | New |
| `assets/` CSS | CSS inside each section | A theme CSS file |
| `assets/theme.js` | None | Not possible (section 3) |

Already equal or better: `blocks/` (saved blocks), Arabic and English in every setting, drafts, motion settings, about 60 kit sections with about 258 looks.

## 3. What must stay different

- **No seller JavaScript** (CLAUDE.md rule 9). Cart drawer, quick view, options and search come from Tallaby's own script, switched on by settings. `assets` holds CSS only.
- **`layout/theme.liquid` is limited.** The seller arranges the frame; Tallaby always adds the head, SEO, tracking and scripts, so an edit can't break them.
- **Checkout and payment stay Tallaby pages**, as on Vondera.
- **Sign-in and account:** the theme styles around them; the forms and personal data stay Tallaby's own parts.
- **Buying must never break.** The Liquid product page uses today's buy box as a part, and every product kind (simple, options, pre-order, bundle, digital, customer fields) is bought in a test first.
- **Existing stores don't change** (rule 17). They keep what they have; a store gets the new structure when it picks a template again.
- **Old theme ZIPs still open.** New ZIPs use the new folders.

## 4. Target

```
assets/     theme.css
blocks/     saved blocks
config/     settings_schema.json  settings_data.json
layout/     theme.liquid
locales/    ar.default.json  en.json
sections/   header-group.json  footer-group.json  header  footer  announcement-bar
            main-product  main-collection  main-search  main-cart  main-blog  main-article
            main-404  main-list-collections  main-login  main-account  + the theme's own
snippets/   product-card  price  image  icon  gallery  options  pagination …
templates/  index  product  collection  list-collections  search  cart  page.<slug>
            blog  article  404  customers/login  customers/account
```

## 5. Phases and time

Claude's own working time, checks included. **Basis:** the overview page and the Monaco editor were about 4,800 changed lines in about 65 minutes of work on 2026-12-30. The shared sections below are planned at about half that speed, because buying and looks need more testing. On 2026-12-15 about 80 templates' pages were rebuilt in Liquid within one day.

| Phase | Work | Hours |
| --- | --- | --- |
| 1 Structure | Folders, one section for many pages, snippets, groups, settings files, locales, layout, ZIP | 3–4 |
| 2 Pages | Collection, list, search, cart, blog, article, 404, sign-in and account | 2.5–3.5 |
| 3 Product page | Main product with blocks, reviews, related; buy tests for every product kind | 2–3 |
| 4 All templates | Shared home rows, contact form, 7 headers and footers; move 121 + 48 themes; look at each, new card pictures | 3–4.5 |
| 5 Finish | Editors (Drag & Drop, AI, code) on the new pages, docs in Arabic and English, full checks | 1.5–2 |
| **Total** | | **12–17** |

Not included: the owner's review and answers, uploading flagship pictures (F-179d), and the deploy. The least certain parts are phase 3 (buying) and the visual check of 169 themes in phase 4.

**Order:** phases 1 to 3 on Tallaby Classic first, for the owner to try; then phase 4 on the rest. Everything behind a platform switch until approved. Expected without a migration (the site is stored as JSON); to be confirmed in phase 1. Different product templates per product would need one, and are left out.
