# Themes as theme files

What it does: the theme gets the same folders as Tallaby Classic (`sections`, `snippets`, `templates`, `config`, `locales`, `layout`, `assets`), so a seller can change every page in the Code Editor. **Its look must not change.** Design: `docs/superpowers/specs/2026-12-30-flagship-theme-files-design.md` (F-148).

Every theme is one (2026-12-31): Classic has its own files, and one converter does all the others, older themes, flagships and digital ones: `packages/store-sections/src/templates/flagship-files/`. There is no list to add a key to, and nothing to write per theme unless the comparison finds a difference. A theme the converter can't read falls back to its old form and logs an error.

| File | Holds |
|---|---|
| `index.ts` | `flagshipThemeConfig(key, base)`; `TREES` reads the words, lists and links of the old sections; `cardLook` finds the theme's product card |
| `sections.ts` | The sections that were element trees: contact form, product, product text, reviews, related products, and the two home rows of the older themes (`ROW_SECTIONS`) |
| `snippets.ts` | Icons, the product card's heart class and the cart button |
| `theme-css.ts` | `theme.css`: Classic's, with the seven product card looks |

## Steps, for a group of up to 5 themes

1. `git status --short`: other sessions' files are not yours.
2. Compare, from `packages/store-sections`, at most 3 themes at once:
   ```
   PLAYWRIGHT_DIR=<path to playwright-core> node scripts/compare-code.mjs --theme-pages <key>
   ```
   It draws home, about, contact, FAQ and product, old and new, full and empty store, in Arabic (1440, 390) and English (820). A theme whose old footer wasn't Liquid differs by the app link, now in its own row: check it with `COMPARE_NO_APP=1`. `--ids product` does one page; `--keep` keeps the pages to open.
3. **"All look the same."**: done.
4. **A difference:** the first line says what moved (`before` / `after`: place, size, weight, colour, words). Fix the cause:
   - The old section has a look the shared file can't do: add a **setting** to that file in `sections.ts`, read it from the tree in `TREES` (`index.ts`), and keep its default as today.
   - A look that repeats on several pages (product card, buttons, letters) is a **theme setting** instead, as `card_look` is (`index.ts`, `theme-css.ts`), so the category and search pages follow it too. The comparison doesn't draw those pages. A theme whose home page has a kit products grid keeps that grid's card there (`shop_card`, read by `catalogSection`).
   - Then compare every theme that uses what you changed again.
5. Tests: `npx vitest run src/templates/flagship-files src/templates/classic/theme`. They run for every theme. No `:has()` in the CSS: the safety filter drops it.
6. Hand back: the keys, what the comparison said for each, every setting added and why. The manager reviews the diff and commits.

## Never

- Change a theme's own `sections.ts`, `demo.ts` or `index.ts`, a section id, or Classic's files.
- Write a file or a CSS rule for one theme only, or raise the comparison's limits to make it pass.
- Release a theme (`CODE_TEMPLATES`), retire one, push, deploy or commit.
- Stop at "almost the same". If a difference can't be fixed with a setting, say so.
