# themes.tallaby.com: new theme page, protected demo, moving rows (ROADMAP.md F-122j)

Owner request and approval: 2026-12-30. Extends [`2026-12-03-theme-store-design.md`](2026-12-03-theme-store-design.md).

## Why

"View demo" opened the whole theme in its own tab, and every theme page served a full-length screenshot. A competitor, a one-click page capture or an AI tool could copy a theme from either.

**Goal:** a visitor sees and browses the whole theme inside our page, and nothing outside our page shows it.
**Honest limit:** no website can stop ordinary screenshots of what is on screen, or a person determined to forge browser headers. This stops direct opening, simple bots, and one-click full-page captures.

## Decided by the owner (2026-12-30)

| Question | Answer |
| --- | --- |
| Protection | Strong: demo only in a frame in our pages, with a pass that expires in minutes; no full-length screenshots; the dashboard's preview tab goes too |
| Prices | Labels now ("Free, included in every plan"); paid themes later, by the 2026-12-03 design |
| Creators | Open sign-up with Talent accounts, automatic checks, then Admin approval; free themes first |
| Order | 1 this document, 2 seller reviews, 3 creators. Steps 2 and 3 need a migration, approved separately |

## Approaches for the demo

| Way | Trade-off |
| --- | --- |
| Frame with a plain address | As the reference site does. The address still opens in a tab |
| Pictures only | Safest, but sellers can't browse the theme |
| **Frame with a signed pass (chosen)** | Browsable in our page; direct opening goes back to the theme page |

## How the demo is protected

1. Our pages frame an address on their own host: `/api/template-frame/<key>?locale&page&edition&thumb&home`. It answers only a frame of the same origin (`Sec-Fetch-Dest: iframe`, `Sec-Fetch-Site: same-origin`), and forwards to `preview.<root>/template-preview/<key>` with `pass=<expiry>.<HMAC>`.
2. The pass is bound to the theme key and opens a page for 2 minutes. Moving between the demo's own pages keeps working for 30 minutes.
3. The key is derived from `REVALIDATE_SECRET`, which every Next app already shares. Without it, production refuses every preview (fails closed).
4. The storefront's `proxy.ts` checks each `/template-preview` request on any host. Opened as a page, or by a known bot: a redirect to the theme's page. Anything else that fails: a short 403 page.
5. `Content-Security-Policy: frame-ancestors` lists only tallaby.com, themes, dashboard and Admin.
6. In the page, `FrameGuard` empties the document if it is ever the top window.
7. Development is open, so `template-shots.mjs` works; `TEMPLATE_PREVIEW_GUARD=1` turns the check on locally.

## Screenshots

Stored shots are cut to the first screen (600×850, 1200×1700, phone 600×1300), plus two separate parts of the page (1200×750) for the theme page. The full files leave `public/`. Every shot address gets `?v=3`, because the CDN keeps the old files for a year: **purge `/template-previews/*` at deploy.** Git history keeps the old files.

## Theme page, in order

Dark stage with the first screen; computer and phone switch; Maximize (same page, Esc closes); floating bar with name, price, View demo, Use this theme → name, price, creator, last update → three pictures → features → details → similar themes → why Tallaby themes, and create a store. No reviews block until real reviews exist.

## Moving rows (home)

Two rows gliding in opposite directions, themes from different industries, some with a phone in front. They stop on mouse enter, on keyboard focus and with a pause button; with reduced motion they stand still and scroll by hand.

## Not in this step

Prices, purchases, reviews, creators, uploads, "stores using this theme" (needs the sellers' consent).
