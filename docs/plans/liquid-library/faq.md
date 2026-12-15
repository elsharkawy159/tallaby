# Liquid library: FAQ (F-146, plan Task 6)

Mapping of the 10 tree designs in `packages/store-sections/src/designs/faq/` to kit sections and library entries.
Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **10 designs → 1 new kit section (`faq`) → 10 entries → 0 dropped.**

## 1. Distinct structures found

Every design is a list of questions and answers around a head; they differ by layout only.

| Structure | Designs |
|---|---|
| Accordion list | faq-simple (centred column), -side (head, photo, questions), -columns (two columns in a ruled box), -numbered (big numbers, hairlines), -panel (brand help panel with WhatsApp and call) |
| Grouped accordion | faq-classic (sticky group list, groups, help card), -help (tinted header with a search box, groups in columns), -topics (a card per group) |
| Answers always shown | faq-cards (cards with an icon), -chat (question and answer as chat bubbles) |

The trees' help buttons linked to a typed `wa.me/2010…` and `tel:` number; the kit links only the store's own
`shop.whatsapp_url` / `shop.phone_url` and leaves a button out when the store has not set it. The help search box
leads to the store search route (`routes.search_url`), not a FAQ search, and says "Search products".

## 2. Kit section `faq` (new, `sections/faq.ts`)

Questions open with native `<details>` / `<summary>` (no script). Block `question` (`question`, `answer`: one
paragraph per line); block `group` (`title`) starts a group of the questions after it (grouped, help, topics; other
layouts ignore groups). A question with no question or answer is skipped; none left = nothing drawn.

| id | type | options / default |
|---|---|---|
| `layout` | select | `list` \| `split` \| `columns` \| `cards` \| `numbered` \| `chat` \| `panel` \| `grouped` \| `help` \| `topics` |
| `open_first` | checkbox | true: the first question starts open |
| `eyebrow`, `heading`, `line` | text/textarea | the head |
| `button`, `link` | text/url | one link under the questions (or in the help card) |
| `whatsapp_label`, `phone_label` | text | buttons to the store's own WhatsApp and phone (panel, help card) |
| `help_heading`, `help_line` | text | the help card (grouped, help) |
| `search_label` | text | the help centre's search link |
| `image`, `image_alt` | image_picker/text | split: the photo between head and questions |

The composed file stays under 40 KB (test). The `faq-page` section (themes' FAQ page) is unchanged.

## 3. Entries (`library/entries/faq.ts`)

| Design id | Entry id | Preset |
|---|---|---|
| faq-classic | faq-classic | grouped, 3 groups, help card with WhatsApp and contact |
| faq-simple | faq-simple | list, 5 questions |
| faq-side | faq-side | split, photo slot `stock:photo:3`, contact button |
| faq-cards | faq-cards | cards, 4 questions, "All questions" |
| faq-help | faq-help | help, 3 groups, search link, help card |
| faq-columns | faq-columns | columns, 6 questions |
| faq-panel | faq-panel | panel, WhatsApp and call, 7 questions |
| faq-numbered | faq-numbered | numbered, 4 questions |
| faq-chat | faq-chat | chat, 3 questions |
| faq-topics | faq-topics | topics, 3 groups, all closed |

## 4. Copy

Seven demo questions, true for every Tallaby store: how to order, the confirmation page, changing an order
(contact us), the delivery cost and payment methods (shown before the order is confirmed). Delivery time and the
return policy are the seller's facts: those answers read "Edit this answer to match your store: write …". No
delivery times, return windows or payment promises.
