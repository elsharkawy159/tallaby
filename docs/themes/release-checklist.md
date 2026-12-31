# Release checklist

## A theme enters the gallery

**Design**
- [ ] Identity gate passed on the finished pictures, computer and phone
- [ ] `niche-template-qa` says ready, in Arabic and English
- [ ] Tested with long names, one product, no products, no photos, sold out, a price with a discount

**Use**
- [ ] Keyboard only: visible focus, Escape closes a drawer and focus goes back
- [ ] Text contrast 4.5:1, controls 3:1, touch targets 44 px
- [ ] Controls move in 120 to 180 ms, drawers in 220 to 320 ms; reduced motion is respected; anything that plays by itself can be paused
- [ ] Nothing important appears only on hover
- [ ] Options, filters, cart and checkout tried in a browser, ar and en, 390 and 1440 px

**Speed** (a published demo store, phone): LCP at most 2.5 s, INP 200 ms, CLS 0.1

**Shipping**
- [ ] Pictures are on `library-media/editions/<key>/` (the owner uploads)
- [ ] Theme files: compared (`compare-code.mjs --theme-pages <key>`), "All look the same."
- [ ] Moved from `FLAGSHIP_THEMES` to `CODE_TEMPLATES`, with rows in `NICHE_TEMPLATES` and `TEMPLATE_RELEASES`
- [ ] Card pictures (`template-shots.mjs`) and share image (`theme-share-images.mjs`)
- [ ] `roster.md`, docs page, changelog on the day it is live

## A theme leaves the gallery

- [ ] Its trade already opens a better theme in the gallery
- [ ] `git mv` its folder to `templates/retired/`, add it to `RETIRED_TEMPLATES` and to `RETIRED_THEMES` with its replacement (the old theme page then redirects by itself)
- [ ] Out of `catalog.ts`, `NICHE_TEMPLATES` or `NICHE_ALTERNATES`, `releases.ts`, `card-styles.ts`; its test file goes, `retired.test.ts` covers it
- [ ] Its card and share pictures deleted, `template-shots.mjs --manifest-only` run
- [ ] tallaby.com doesn't show it: `home-theme-shot.tsx`, `themes-picks.ts`, `theme-shown-as.ts`
- [ ] A theme that carries a pack (`edition` on its row) needs its pack moved or dropped first
- [ ] Delete the retired code only when no store has the key
