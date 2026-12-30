# Finish Tallaby Classic: header, footer, account, categories page, theme settings (F-148)

Owner, 2026-12-30: "Finish Classic. Header, footer, account, categories page and
theme settings; other templates wait". It continues
[theme files on Classic](2026-12-30-theme-files-classic-design.md). Same switch
(`theme_files`, off), no new migration: `0238` already allows the page kinds.

## Goal

Every storefront page of a store that starts from Tallaby Classic can be changed
in theme files, except checkout and payment. Classic looks the same as today
until the seller changes something.

## Decisions

1. **Categories page.** Kind `list-collections`, at `/categories` on the store's
   host. A seller's own page with that slug wins. Without the theme page (or with
   the switch off) the address answers as it does today.
2. **Header and footer.** `site.header` and `site.footer` stay stored as they are:
   they hold the seller's Header & footer settings and are the fallback. When the
   theme has `sections/header.liquid` or `sections/footer.liquid`, the storefront
   draws that file in its place, inside the same sticky wrapper. Liquid gets what
   the seller set: menu with drop-downs, icons per device, announcement bar,
   colours, logo size, footer columns, texts. Today's part is drawn when the file
   is missing, fails, draws nothing or lacks the cart link, and on every shared
   page that draws no code (checkout, payment, orders).
   The Tallaby credit is added by us after a footer file, by today's rules (F-110).
3. **Sign-in and account.** Kinds `login` and `account`. The form and the account
   content are drawn by us **between** the theme's sections, never inside one:
   a marker section says where. Scoped CSS can't reach a sibling, so no theme code
   touches a password, an address or an order. The routes read the page only on a
   store's host. Checkout, payment and order pages stay without theme code.
4. **Theme settings.** Classic's `settings_schema.json` grows from 3 options to
   groups: buttons, product card, forms and fields, cart, header, colour schemes.
   Every default equals today's look. Colours, fonts, corners and widths stay in
   the design system, which every file already reads; they are not repeated.
5. **Fallback everywhere.** A page that can't draw its main part shows the fixed one.

## Never

Seller JavaScript, theme code on checkout or payment, changes to `place-order.ts`
or sign-in logic, a changed look for Classic, a changed existing store, other
templates.

## Rules that apply

`CLAUDE.md` 3, 5, 8, 9, 12, 13, 15, 17, 19, 21, 22 (no public page until live), 23.

## Accepted when

- Header and footer files draw Classic's look at 1440, 820 and 390 px, Arabic and
  English, and follow every setting of the Header & footer page.
- Theme CSS and HTML can't select or wrap a field of the sign-in form (test).
- Checkout, payment and order pages send the same HTML with the switch on and off.
- With the switch off, nothing on any storefront changes.
- Both editors, the ZIP and the AI open, save and restore the new files.
- Lint, types and tests pass for every changed package.

## Order

Categories page, sign-in and account, header and footer, theme settings, editors
and ZIP, looks and buying tests, docs. One commit per finished part.
