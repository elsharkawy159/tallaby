# Liquid library: contact (F-146, plan Task 6)

Mapping of the 11 tree designs in `packages/store-sections/src/designs/contact/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **11 designs → 1 new kit section (`contact`) → 7 entries → 4 dropped.**

## 1. What the store exposes

The trees typed a demo number, email and address (`_shared.ts`: `+20 100 123 4567`, `hello@store.com`, "24 Tahrir
St"). The kit reads the store's own details from Liquid `shop` (`code/liquid-objects.ts`): `whatsapp_url`,
`whatsapp_number`, `phone`, `phone_url`, `email`, `email_url` and `social`. `shop` has **no address, opening hours
or map**, so those are settings the seller types (empty by default; the address may link to a typed map URL).
A detail the store has not set is left out; with nothing left the section draws nothing.

## 2. Kit section `contact` (new, `sections/contact.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `classic` \| `form` \| `strip` \| `big` \| `bento` \| `whatsapp` \| `router` |
| `eyebrow`, `heading`, `line` | text/textarea | the head |
| `button`, `button_2` | text | buttons to the store's own WhatsApp and phone (classic, bento, whatsapp band) |
| `address`, `map_link`, `hours` | text/url/text | the seller's own facts, shown as details |
| `show_social` | checkbox | the store's social links |
| `form` | form | `{% store_element 'form' %}` (classic, form). Presets hold `contact`, which `bindLibraryForms` binds to the store's contact form; with no form the form layout shows the details instead |
| `image`, `image_alt` | image_picker/text | classic: a store photo under the details |

Block `item` (`title`, `line`, `contact`: `whatsapp` \| `phone` \| `email` \| `link`, `link`; max 8): ticked lines
in `form`, option tiles in `router` (an option with nowhere to go on this store is skipped). The details are drawn
once in the markup (the composed file stays under 40 KB). The `contact-page` section (themes' contact page) is unchanged.

## 3. Entries (`library/entries/contact.ts`)

| Design id | Entry id / result | Preset |
|---|---|---|
| contact-classic | contact-classic | message card with WhatsApp and call, details as rows, photo slot `stock:photo:1` |
| contact-form | contact-form | form `contact`, three ticked lines |
| contact-strip | contact-strip | strip of equal cells |
| contact-big | contact-big | big type |
| contact-bento | contact-bento | big brand WhatsApp tile + small tiles |
| contact-whatsapp | contact-whatsapp | brand band, "Ask us on WhatsApp" (the tree's sample chat dropped: a made-up conversation) |
| contact-router | contact-router | 4 options: product question and order (WhatsApp), call, something else (contact page) |
| contact-hours | dropped | its look is a typed weekly timetable (invented hours); the `hours` setting covers a store's hours |
| contact-visit | dropped | a typed branch, address and hours over a store photo; `address`, `map_link`, `hours` cover it |
| contact-branches | dropped | invented branches, cities, hours and phone numbers |
| contact-team | dropped | invented people (names, roles, "online" dots) |

## 4. Copy

No typed number, email or address in any preset. The tree's router options "Return a product" and "Warranty
claim" (services a store may not offer) became "A product question" and "About my order". "Order on WhatsApp"
became "Ask us on WhatsApp".
