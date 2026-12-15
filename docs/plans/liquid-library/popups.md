# Liquid library: popups (F-146, plan Task 6)

Mapping of the 7 tree designs in `packages/store-sections/src/designs/popups/`. Counts: **7 designs → 1 kit section
(`popup`) → 5 entries → 2 dropped.**

## 1. The renderer gained a popup contract first

The trees drew pop-ups inline (no trigger, overlay or memory). A Liquid section now asks to open over the page through
a first-party contract, never its own script (`CLAUDE.md` rule 9):

- **Contract** (`code/code-actions.ts`, `CODE_POPUP_ATTRS` + `isCodePopupAttr`): `data-tl-popup="enter|exit|timer"`,
  `data-tl-popup-delay` (whole seconds 0-999, capped at 300), `data-tl-popup-once="visitor|session"`,
  `data-tl-popup-place="center|corner"`, `data-tl-popup-close` (no value). The cleaner (`sanitize-code.ts`) keeps
  exactly these names and values; `data-tl-popup-open` and `popover` are the runtime's only.
- **Runtime** (`render/popup-runtime.client.tsx`, `PopupRuntime` / `startPopups`, exported from
  `@workspace/store-sections/client`): mounted by the storefront shell on store pages only (`site && !shared`: not
  checkout, orders or account), and it refuses any `/checkout` path itself. It opens the box in the top layer
  (`popover="manual"`; a fixed box with a shadow backdrop without popover support) as a dialog labelled by its
  heading. `center` is modal (aria-modal, focus moved in and trapped, page scroll locked, focus returned; a bottom sheet
  on phones); `corner` is a small non-modal card. Esc, `data-tl-popup-close` buttons, a link inside or a tap on the
  backdrop close it. At most one popup per page view and none while another dialog is open (it retries for 30 s).
  Memory: sessionStorage (`session`) or localStorage (`visitor`), keyed `tl-popup:<storeId>:<section id>:<n>`.
  `exit` on a touch screen falls back to the delay (at least 10 s). Motion only without `prefers-reduced-motion`.
- **CSS** (`POPUP_CSS`, drawn by the runtime so it is in the server HTML): a closed popup is `display:none` and its
  section's wrappers are `display: contents`, so the page shows no empty band.
- **Editor:** the canvas mounts no popup runtime and no `POPUP_CSS`, so a popup section is drawn in the page as an
  ordinary card and edited like any Liquid section; it never opens there (the same holds for the site preview and
  template previews, which don't mount it either).

## 2. Mapping

| Design id | Result | Note |
|---|---|---|
| popup-welcome | `popup` (photo, enter, once per visitor) | newsletter sign-up, no "10% off"; `form: newsletter` bound on insert |
| popup-exit | `popup` (card, brand, exit) | "Before you go" with a link to new products; no cart or free-delivery claim |
| popup-whatsapp | `popup` (chat, corner, timer 15 s) | the store's own WhatsApp with a first message; nothing without one |
| popup-restock | `popup` (card, tint, timer 30 s), "Ask for a product" | a site-wide popup can't know a sold-out product (the product page has back-in-stock alerts); asks through the contact form |
| popup-reward | `popup` (code, shelf, timer 10 s), "Offer code" | offer and code are seller settings, empty and hidden by default |
| popup-app | dropped | a section can't tell whether the store has an app; the app button lives in the header and footer |
| popup-sale-end | dropped | an offer with a typed end date; the announcement bar and promotions entries cover it |

Settings of `popup`: `trigger`, `delay`, `once`, `place`, `layout` (card, photo, chat, code), `tone` (page, tint, brand,
shelf), `image`, `image_alt`, `image_side`, `eyebrow`, `heading`, `line`, `prize`, `code`, `form`, `button`, `action`
(link, whatsapp), `link`, `message`, `dismiss`. Card pictures not shot yet (`liquid-library-shots.mjs --ids popup-...`
needs the dev server; a popup draws inline there, as in the editor).
