# Turning a flagship into theme files

What it does: the theme gets the same folders as Tallaby Classic (`sections`, `snippets`, `templates`, `config`, `locales`, `layout`, `assets`), so a seller can change every page in the Code Editor. **Its look must not change.** Design: `docs/superpowers/specs/2026-12-30-flagship-theme-files-design.md` (F-148).

One converter does all of them: `packages/store-sections/src/templates/flagship-files/`. There is nothing to write per theme unless the comparison finds a difference.

| File | Holds |
|---|---|
| `index.ts` | `FLAGSHIP_FILE_THEMES` (the converted themes) and `flagshipThemeConfig(key, base)` |
| `sections.ts` | The five sections that were element trees: contact form, product, product text, reviews, related products |
| `theme-css.ts` | `theme.css`: Classic's, with the flagships' product card |

## Steps, for a group of up to 5 themes

1. `git status --short`: other sessions' files are not yours.
2. Compare, from `packages/store-sections`, at most 3 themes at once:
   ```
   PLAYWRIGHT_DIR=<path to playwright-core> node scripts/compare-code.mjs --theme-pages <key>
   ```
   It draws home, about, contact, FAQ and product, old and new, full and empty store, in Arabic (1440, 390) and English (820). `--ids product` does one page; `--keep` keeps the pages to open.
3. **"All look the same."**: add the key to `FLAGSHIP_FILE_THEMES`.
4. **A difference:** the first line says what moved (`before` / `after`: place, size, weight, colour, words). Fix the cause:
   - The old section has a look the shared file can't do: add a **setting** to that file in `sections.ts`, read it from the tree in `TREES` (`index.ts`), and keep its default as today.
   - Then compare `shoala`, `khizana` and `minaa` again: they share the file.
5. Tests: `npx vitest run src/templates/flagship-files src/templates/classic/theme`. They run for every key in the list.
6. Hand back: the keys, what the comparison said for each, every setting added and why. The manager reviews the diff and commits.

## Never

- Change a theme's own `sections.ts`, `demo.ts` or `index.ts`, a section id, or Classic's files.
- Write a file or a CSS rule for one theme only, or raise the comparison's limits to make it pass.
- Release a theme (`CODE_TEMPLATES`), retire one, push, deploy or commit.
- Stop at "almost the same". If a difference can't be fixed with a setting, say so and leave the key out.
