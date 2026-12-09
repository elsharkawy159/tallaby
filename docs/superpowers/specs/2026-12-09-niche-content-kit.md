# Niche content kit (ROADMAP F-139, owner 2026-12-09)

Owner: "are you writing for the industry to be applied on any theme even for new themes or writing for each theme?" → one standard content kit per niche, and every theme (today's and every new one) reads only the kit, so one niche pack works on every theme of its industry with no per-theme writing. Owner: "ok continue".

## 1. The rule

- A **pack** (`editions/packs/<industry>/<niche>.ts`) fills the whole kit (§2), once.
- A **theme** (edition-ready look) may declare as **required** only kit slots. A slot outside the kit (a trade-specific section: size table, delivery zones, price menu, stats, comparison) may only be **optional**: the theme builds that section when the pack has the slot and leaves it out otherwise (the README's `optional` mechanism). A test fails when a theme requires a non-kit slot (an allowlist of not-yet-converted themes shrinks to empty).
- With its own default content a converted theme builds byte-for-byte what it built before (`look-guard.test.ts`). Fixtures are never edited.
- So: every pack × every theme of its industry builds; a new theme that only reads the kit works with every pack on day one.

## 2. The kit (named slots, every text `{ ar, en }`)

Existing named groups stay as they are: `store`, `announcement.0..2`, `labels.search|about`, `nav.N`, `hero.{alt,eyebrow,title,line,cta}`, `categories.title`, `products.primary.{title,line,eyebrow}`, `story.{alt,eyebrow,title,text,cta}`, `trust.0..3`, `newsletter.{title,line,eyebrow,note}`, `footer.line`, `about.*`, `contact.{title,line,heading}`, `faq.{line,question,answer}`, photos `hero.wide|tall`, `tiles.N`, `banner`, `story`, `about`.

New kit groups (replacing today's per-theme `custom.*` names):

| Kit slot | Replaces (today's custom slots) | Photo fallback when the pack has none |
|---|---|---|
| `hero.badges.0..2` (≤ 3 words each) | `hero-sticker-N`, `hero-piece-N`, `hero-side-N-tag` | — |
| `hero.cta2`, `hero.note` | `hero-cta-2`, `hero-note` | — |
| `slides.0..1.{alt,eyebrow,title,line,cta}` | `slide-2/3-*`, `hero-2/3-*` | `photos.slides.N` ← `story`, `banner` |
| `banner.{alt,eyebrow,title,line,cta}` | `banner-*` | `photos.banner` (exists) |
| `features.{eyebrow,title,line}`, `features.items.0..3.{title,line,alt}` | `story-point-N`, `anatomy-N`, `routine-N`, `care-*`, `fit-*`, `fabric-*`, `open-box-N`, `service-N-title` | `photos.features.N` ← `tiles.N` |
| `lookbook.{handle,line}` | `lookbook-handle`, `lookbook-line` | `photos.lookbook.0..4` ← tiles, then `story` |
| `faq.items.0..4.{question,answer}` | `faq-N-question/answer` | — |
| `contact.{phone,email,address,hours}` | `contact-*` | — |
| `newsletter.interests.0..3` | `newsletter-interest-N` | — |
| `categories.{eyebrow,line}` | `categories-eyebrow`, `categories-line` | — |
| `promises.{title,line}` | `trust-title`, `promises-title`, `promises-line`, `trust-line` | — |
| `labels.{shopAll,best}`, `storeShort` (top-level copy slot: `store` is the demo store's own and always present, so it cannot hold a checked slot) | `shop-all`, `best-label`, `shelf-best-label`, `store-short` | derived (`withKitDerivations` in `industry.ts`): the pack's custom wording, else the neutral labels / its store name |

Photo fallbacks are derivations (like F-139c): they fill a kit photo only when the pack has none, never over pack content and never in a theme's own build. A pack may supply its own (Codex) photos later. Unlike F-139c's, the kit derivations also apply on a pack's approved looks, for the kit slots the look requires (F-139e1).

Built (F-139e1): `editions/kit.ts` (`KIT_SLOTS`, `KIT_COUNTS`, `isKitSlot`; `nav.N` is `nav.0..3`, the most any look uses), `withKitDerivations` in `editions/industry.ts`, `kitCopyProblems` and `kitCoverage` in `editions/validate.ts`, the guard `editions/kit.test.ts` with the shrinking allowlist `editions/kit-pending.ts`.

Not in the kit (optional only): sizes, zones, service menus and prices, price bands, budget, stats, versus/compare, stories, video, lead lines, finder-per-person, craft statement, note, panel, look (shop-the-look dots; a pack with `look` keeps it).

## 3. Copy rules

`template-copywriter` skill: no offers, no fake facts (no ratings, counts, years, certifications), no promised services, plain Arabic, hero title ≤ 6 words, badges ≤ 3 words. Demo contact details are obvious demo values in the same format packs use today.

## 4. Order of work

1. Kit types, validator, photo fallbacks, the "required ⊆ kit" test with an allowlist (F-139e1).
2. Convert themes to the kit, industry by industry (fashion first), byte-for-byte (F-139e2…).
3. Fill the kit in every existing pack, industry by industry (F-139e…).
4. New packs for the 54 niches without one, with Codex photos (F-139f).
