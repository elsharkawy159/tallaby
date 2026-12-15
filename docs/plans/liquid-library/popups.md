# Liquid library: popups (F-146, plan Task 6)

Mapping of the 7 tree designs in `packages/store-sections/src/designs/popups/`. Counts: **7 designs → 0 kit sections →
0 entries → 7 dropped-pending.**

## 1. Why none is built: missing renderer capability

A pop-up needs a container that opens over the page on a trigger (on entry, on exit intent, after a timer, on scroll) and
closes and stays closed. A Liquid code section has no way to ask for that without its own script (rule 9):

- `code/code-actions.ts` lists only `add-to-cart`, `buy-now`, `wishlist` and `toggle`. `toggle`
  (`render/code-actions.client.ts`) shows or hides a panel of its own node **on a click**; it has no time, exit or
  scroll trigger, no overlay or backdrop, no focus trap and no "don't show again" memory.
- `code/store-elements.ts` has no popup, modal or bar element; the only modal runtime is the header menu sheet
  (`render/menu-sheet-runtime.client.tsx`, `dialog[data-sf-sheet]`), which is the renderer's own and not open to code.
- The site importer removes pop-ups for the same reason (`code/import/behaviours.ts`, `removePopups`).

**Missing:** a first-party popup contract, e.g. `data-tl-popup="enter|exit|timer"` (+ `data-tl-delay`, a once-per-visit
memory) on a code section's root, run by a renderer runtime that shows it as a modal `<dialog>` with a close button,
Esc, focus trap and reduced motion, and never on checkout. Until it exists these stay out of the library.

The trees drew these inline as ordinary sections; inline copies are not popups, and the parts that work inline are
already library entries (below), so nothing is lost meanwhile.

## 2. Mapping

| Design id | Result | Note |
|---|---|---|
| popup-welcome | dropped-pending | also an offer ("10% off your first order"): its demo would be rewritten without one |
| popup-exit | dropped-pending | also promises free delivery and has no exit trigger |
| popup-app | dropped-pending | typed rating "4.8 · Free" (a fake fact); the store's app button is the `app_button` store element |
| popup-whatsapp | dropped-pending | a floating chat button; inline, `contact-whatsapp` covers it |
| popup-restock | dropped-pending | inline, a form section covers it (`contact-form`, newsletter entries) |
| popup-sale-end | dropped-pending | an offer bar with a typed end date; the `countdown` store element exists for a later version |
| popup-reward | dropped-pending | a prize and a code ("Free delivery", FREESHIP): an offer |
