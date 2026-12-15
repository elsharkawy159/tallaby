# Liquid library: newsletter (F-146, plan Task 6)

Mapping of the 13 tree designs in `packages/store-sections/src/designs/newsletter/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **13 designs → 1 kit section (`newsletter`, extended) → 10 entries → 3 dropped.** The seed entry
`newsletter` is retired; its look is the default of the settings (`layout: stack`, `tone: tint`).

Every entry draws the **store's own newsletter form** (`form` setting, `{% store_element 'form' %}`): the library
binds it when the store has one (`bindLibraryForms`), and without a usable form the whole section hides. No entry
promises a discount, a gift or a sending rhythm.

## 1. Distinct structures found

All are a heading, a line and the form, laid out differently: centred column; copy beside the form; one slim band;
a huge headline over a ruled row; a photo beside the copy; a card over a photo; a letter card; topic chips over the
form. One kit section with a `layout` select covers them.

## 2. Kit section `newsletter` (extend `sections/newsletter.ts`)

Existing: `heading`, `line`, `form`. New:

| id | type | options / default |
|---|---|---|
| `layout` | select | `stack` (centred column, today) \| `split` (copy at the start, form at the end) \| `strip` (slim band, icon and copy then the form) \| `big` (huge headline, then a ruled row of line and form) \| `photo` (photo half and copy half) \| `banner` (paper card centred over a photo; photo strip on top on phones) \| `letter` (paper letter card, a signature line under the text) |
| `tone` | select | `tint` (soft brand tint, today) \| `brand` \| `shelf` \| `page` |
| `frame` | select | `band` (full-width colour, today) \| `card` (rounded panel in the page width) \| `ruled` (two hairlines, no fill) |
| `media_side` | select | `start` \| `end` (photo layout) |
| `form_layout` | select | `inline` (today) \| `stacked` |
| `icon` | checkbox | a mail icon over (or before) the heading |
| `eyebrow`, `note`, `signature` | text | small line over the heading; a small note under the form («بدون رسائل مزعجة…»); the letter's sign-off (the store's name follows it) |
| `image`, `image_alt` | image_picker, text | photo, banner and stack (a band over the words) layouts; empty → the photo part is left out |

Blocks: `topic` (`label`), max 8: chips that say what the emails are about, drawn over the form.

## 3. Mapping

| Design | Entry id | Preset settings |
|---|---|---|
| newsletter-classic | `newsletter-classic` | `split`, `tone: brand`, `frame: card` |
| newsletter-centered | `newsletter-centered` | `stack`, `tone: shelf`, `icon`, eyebrow «النشرة», note |
| newsletter-big | `newsletter-big` | `big`, `frame: card`, `tone: tint` |
| newsletter-ruled | `newsletter-ruled` | `split`, `frame: ruled`, `tone: page` |
| newsletter-strip | `newsletter-strip` | `strip`, `tone: brand`, `icon` |
| newsletter-photo | `newsletter-photo` | `photo`, `media_side: start`, `frame: card`, `tone: page`, eyebrow, note, `stacked`, photo slot 3 |
| newsletter-sticker | `newsletter-sticker` | `photo`, `media_side: end`, `frame: card`, `tone: shelf`, `stacked`, photo slot 3 (no sticker: it was a "10% off" offer) |
| newsletter-banner | `newsletter-banner` | `banner`, eyebrow, note, `stacked`, photo slot 4 |
| newsletter-interests | `newsletter-interests` | `stack`, `tone: page`, 3 `topic` blocks (New in, Tips, Store news; the tree's "Offers" and "Gifts" dropped) |
| newsletter-letter | `newsletter-letter` | `letter`, `tone: shelf`, `stacked`, signature «مع التحية،» + store name |
| newsletter-coupon | — | dropped: the whole design is a "10% off" sticker (an offer the store may not make; no offers in the library) |
| newsletter-offer | — | dropped: a "10% OFF" coupon ticket (same reason; `templates/no-discounts.ts` already kept it out of templates) |
| newsletter-channels | — | dropped: it names WhatsApp beside a form that usually takes an email only (a promise the form may not keep) |

## 4. Differences from the trees (honesty)

- Founder letter: the tree signed it «أحمد، صاحب المتجر» with an avatar letter (a made-up person). The entry signs
  with a sign-off the seller edits and the store's name (`shop.name`); no avatar. Its «رسالة كل أسبوع» eyebrow
  (a rhythm the store may not keep) is gone.
- "Hear about deals first" (sticker) and every amount off are gone.

## 5. Theme placements

Fashion Luxe, Loaf, Pure and the fixture place `newsletter()` with `{ form: "newsletter" }`. The defaults keep
today's look (centred on a soft brand tint, inline form, same classes and rules); no catalog query is added.
