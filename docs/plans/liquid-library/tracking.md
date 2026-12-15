# Liquid library: tracking (F-146, plan Task 6)

Mapping of the 6 tree designs in `packages/store-sections/src/designs/tracking/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **6 designs → 1 new kit section (`order-help`) → 6 entries → 0 dropped.**

## 1. What the store exposes

No section can read an order. Liquid has no order object (`code/liquid-objects.ts`), there is no `order_lookup` store
element (`code/store-elements.ts`: form, video, video_playlist, countdown, search, account_button, language_switch,
theme_switch, app_button) and the storefront has no guest order-lookup route: an order's real status is on the
signed-in shopper's orders page (`/profile/orders`, `apps/ecommerce/app/[locale]/(shop)/(main)/profile/orders`) and on
the order page the confirmation links to. So, as the trees already did, the section explains and routes; it never shows
or asks for order data (rule 5): the orders page link, the store's own WhatsApp (`shop.whatsapp_url`, with a typed first
message through `url_encode`; a call `shop.phone_url` stands in for a problem row on a store with no WhatsApp) and one of
the store's forms (`{% store_element 'form' %}`). Presets hold the form kinds `returns` and `feedback` (Website › Forms
ready-made forms); the dashboard's `bindLibraryForms` binds them to the store's form of that kind, and the render treats a
kind or a form the store lacks as empty, so the WhatsApp button stands in.

## 2. Kit section `order-help` (new, `sections/order-help.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `ask` \| `stages` \| `problems` \| `returns` \| `reschedule` \| `rate` |
| `tone` | select | `page` \| `shelf` |
| `eyebrow`, `heading`, `line` | text/textarea | the head |
| `button`, `link` | text/url | the orders page button (`/profile/orders`; ask, stages, returns) |
| `button_2`, `message` | text | the store's WhatsApp button and its first message (ask, reschedule; returns and rate without a form) |
| `items_title`, `note` | text | a small title over the windows (reschedule), a small line at the end |
| `form` | form | returns, rate |

Block `item` (`icon` select of 10, `title`, `text`, `note`, `message`; max 8): a stage, a problem row, a return step or a
delivery window. An item with no title is skipped; a problem row with nowhere to go is skipped. One items loop draws every
layout (the composed file stays under 40 KB). Draws nothing: `ask` with no button that can go anywhere, `stages`/`problems`
with no item, `returns`/`rate` with neither a form nor the store's WhatsApp, `reschedule` with neither WhatsApp nor windows.

## 3. Entries (`library/entries/tracking.ts`)

| Design id | Entry id / result | Preset |
|---|---|---|
| track-ask | track-ask | panel: orders page and WhatsApp ("Where is my order? Order number: ") |
| track-steps | track-steps | 4 stages (confirmed, packed, with the courier, delivered), orders page button |
| track-returns | track-returns | 3 steps, form `returns`, WhatsApp without the form |
| track-reschedule | track-reschedule | heading, line, WhatsApp button; the windows are blocks the seller adds |
| track-rate | track-rate | big tick, form `feedback`, WhatsApp without the form |
| track-problem | track-problem | 4 rows (late, damaged, wrong item, missing), each with its own WhatsApp message |

## 4. Copy and what is not matched

- No preset states a time, period or service (a test checks digits and time words): the trees' "within hours", "within a
  day", "1–3 days", the "Delivery usually takes 2–4 days" pill, "You have 14 days from delivery", "Courier pickup within 2
  days", "Drop it at a branch" and "We swap it for free" are gone; a seller who offers them types them (`note`, block `note`).
- The tree's typed windows ("10 am – 1 pm" …) are not preset: they are the seller's hours, added as `item` blocks.
- Not matched (needs data no section has): a live order status, an order-number lookup form, a courier map, an event log
  and an order history (library D-c, D-d, D-e, D-h, D-i, never built as trees either), and the trees' star buttons, item
  picker and reason chips (the forms' own fields take their place).
- Card pictures: not shot in this task.
