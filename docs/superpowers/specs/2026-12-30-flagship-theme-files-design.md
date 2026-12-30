# Flagship themes as theme files (ROADMAP F-148)

**Goal.** A flagship theme becomes a theme of files like Tallaby Classic (same folders, every page editable in the Code Editor) and looks as it did. First three: `shoala` (food, shared header), `khizana` (fashion, its own header, thumbnails at the side) and `minaa` (machinery, brand-colour reviews band). Together they cover the product page's variants. Nothing is retired or released by this.

**Approach.** All 38 flagships have the same skeleton, so one converter does the work: `packages/store-sections/src/templates/flagship-files/`. A theme is converted by adding its key to `FLAGSHIP_FILE_THEMES`. Rejected: hand-written files per theme (38 times the same work), and the automatic "Convert to code" (it can't convert a product page, and names files and classes poorly).

| Part | File | From |
|---|---|---|
| Home, about, contact, FAQ sections | `sections/<name>.liquid` | The theme's own Liquid, unchanged; the name is the section id without the theme's key |
| Header, footer | `sections/header.liquid`, `footer.liquid` | The theme's own Liquid. The store's part names the file (`props.file`) and keeps only its values |
| Contact form, product page (4) | `contact-form`, `main-product`, `product-content`, `product-reviews`, `related-products` | Written once; each look (gallery side, thumbnails, buy column, band) is a setting, read from the theme's present page |
| Category, search, cart, blog, post, 404, sign in, account, all categories | Classic's `main-*` files | Shared by import |
| Snippets, words, theme settings, `theme.css` | Classic's, with the flagships' product card; no header settings | Shared by import |

**Rules.** Section ids stay (binds, installs and stores' pages use them). Checkout, payment, cart drawer, sign-in and account forms never run theme code (rule 9). "Use template" keeps the same sections as before: only Classic's copy is true for every store, so only Classic starts whole. Classic's files must stay byte for byte the same. Everything stays behind the `theme_files` switch.

**Out of scope.** The other flagships, releasing, retiring, database changes.

**Done when.** `compare-code.mjs --theme-pages <key>` shows every page the same before and after, in Arabic (1440, 390 px) and English (820 px); the theme tests pass for every key in the list; lint, types and tests pass.
