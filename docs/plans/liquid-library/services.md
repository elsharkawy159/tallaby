# Liquid library: services (F-146, plan Task 6)

Mapping of the 11 tree designs in `packages/store-sections/src/designs/services/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **11 designs → 2 new kit sections (`services`, `service-request`) → 7 entries → 4 dropped.**

## 1. Distinct structures found

No design reads store data except forms; the trees linked to a typed `wa.me/2010…` number and `tel:` line
(`_shared.ts`), which the kit never does.

| Structure | Designs |
|---|---|
| A list of services (name, line, a value, a link) | service-cards (ruled cells, icon disc, "from" price), -price-menu (grouped rows name → price), -plans (3 plan cards, one lifted, ticked perks), -areas (areas with a dot and status), -journey (numbered steps with a duration chip), -support (big contact tiles) |
| A request panel around a store form | service-repair-request (title + form card), -warranty (brand tile with ticks + form), -booking (centred: windows as chips, days line, WhatsApp link, form), -trade-in (conditions with % + brand tile with a big credit figure), -fast-fix (brand band, huge "60 minutes", button) |

Interactivity: none (the trees already replaced the slot picker and trade-in estimator with typed text).

## 2. Kit sections

### 2.1 `services` (new, `sections/services.ts`)

Block `item` (max 24): `icon` (select, 12; unknown → tool), `title`, `line` (plans: one perk per line, split with
`newline_to_br`), `value` (price, time or status the seller writes), `contact` (`link` | `whatsapp` | `phone` |
`email`), `link`, `highlight` (plans: lifted in brand colour; areas: available), `badge` (plans). Block `group`
(`title`): starts a column of the price menu. Contact items link to `shop.whatsapp_url` / `phone_url` /
`email_url`; in `channels` the tile shows the store's own number or email (`shop.whatsapp_number`, `shop.phone`,
`shop.email`) and a channel the store has not set is skipped. No item left = nothing drawn.

| id | type | options / default |
|---|---|---|
| `layout` | select | `cards` \| `menu` \| `plans` \| `areas` \| `steps` \| `channels` |
| `columns` | range | 2–4, default 4 |
| `tone`, `align` | select | `page`/`shelf`, `start`/`center` |
| `eyebrow`, `heading`, `line` | text | the head (`areas`: a start column) |
| `button`, `contact`, `link` | text/select/url | one link under the items (store WhatsApp, phone or a link) |
| `item_button` | text | the plans' button |

Settings 11, file ≈ 35 KB, CSS ≈ 9 KB.

### 2.2 `service-request` (new, `sections/service-request.ts`)

Block `item` (`title`, `value`; max 9): ticks (tile), chips (booking), rows with a value (trade). The form is a
`form` setting drawn by `{% store_element 'form' %}`; an unknown or unbound form id resolves to nothing, so the
form card is left out. Presets set `form: "contact"`, which the dashboard binds to the store's contact form
(`bindLibraryForms`). A `link` button is the form's fallback (shown only with no form); a WhatsApp or phone button
shows beside the form, and only when the store has that contact.

| id | type | options / default |
|---|---|---|
| `layout` | select | `form` \| `tile` \| `booking` \| `trade` \| `band` |
| `icon` | select | the tile's icon (service icons) |
| `eyebrow`, `heading`, `line`, `list_title`, `note` | text | `note` has a clock icon (working days the seller writes) |
| `figure_label`, `figure`, `figure_caption` | text | the big figure of `trade` / `band` ("only if it is true") |
| `button`, `contact`, `link` | text/select/url | |
| `form` | form | |

Settings 14, file ≈ 27 KB, CSS ≈ 6 KB.

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| service-cards | services | `service-cards` | `layout: cards`; 4 example services (الصيانة، التركيب، الاستشارة، طلب خاص) to `/contact`, no prices |
| service-price-menu | services | `service-price-menu` | `layout: menu`; 2 groups × 2 rows, value «اسأل عن السعر», link «تواصل معنا» |
| service-journey | services | `service-journey` | `layout: steps`; 4 request steps, no durations |
| service-support | services | `service-support` | `layout: channels, columns: 3`; WhatsApp, phone, email of the store |
| service-booking | service-request | `service-booking` | `layout: booking`, form contact, button «أو احجز عبر واتساب» (store WhatsApp); no windows or days |
| service-warranty | service-request | `service-warranty` | `layout: tile, icon: shield`, 3 ticks about the form, form contact, fallback «تواصل معنا» |
| service-repair-request | service-request | `service-repair-request` | `layout: form`, form contact, fallback «تواصل معنا» |
| service-plans | — | — | **dropped**: three plans with invented prices (EGP 199/349/479) and perks (loan device, screen accident); every line is a claim. Layout `plans` stays. |
| service-trade-in | — | — | **dropped**: a credit offer («حتى ١٠٠٪»، «رصيد حتى ٩٬٤٠٠ ج.م»). Layout `trade` stays for a seller's real figures. |
| service-fast-fix | — | — | **dropped**: its look is a repair-time promise ("60 minutes"). Layout `band` stays. |
| service-areas | — | — | **dropped**: a list of Cairo districts is a delivery-area claim (template-copywriter §4). Layout `areas` stays. |

## 4. Decisions and risks

1. **No typed phone numbers**: every contact link is the store's own (`shop.*_url`); missing contact = item or button
   left out. The support tiles' reply times ("within an hour", "10 am – 10 pm") and the branch tile are gone.
2. **Copy** (template-copywriter): no prices, durations, warranty terms or areas in presets; the warranty ticks now
   describe the form, not "track repairs online" (no such feature). Setting labels say «تكتبه أنت» / «اكتبه فقط إن
   كان صحيحًا».
3. **Forms**: an unbound `contact` kind renders no form (normalized out), so a store without a contact form sees
   the fallback button instead of an empty card.
4. **Card pictures** not shot in this task.
