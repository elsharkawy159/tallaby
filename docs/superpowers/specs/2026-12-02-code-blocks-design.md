# Code blocks: paste a page, My Blocks, and store parts as files — design

- **Feature:** ROADMAP.md F-119 (owner request 2026-12-02: "a code editor similar to VS Code … easy so anybody can copy a page from ChatGPT and put it into the theme"; then "EasyOrders call it UI Blocks, maybe we can do similar"). Approach approved 2026-12-02: "Agreed, let's implement it … keep going till the end".
- **Builds on:** F-101 code sections (live). It is **not** the F-117 theme system, which stays planned.
- **Switch:** platform switch `code_blocks` (missing row = off). It needs `code_sections` on too. No migration.

## 1. Intent

Anybody can take a page ChatGPT wrote and put it in their store, with the store's real products and a working cart. Developers can open the store's code as files and edit it. Nobody needs to know Liquid.

**Goals**

1. Paste HTML (or drop a `.html` file): it becomes normal builder sections whose text, images and links are fields.
2. Keep pieces as reusable **My Blocks**.
3. Replace the store's **header**, **footer** and **product card** with code, always with **Back to original**.
4. **Edit website** has three options on the same draft: **Drag & Drop**, **UI Blocks** and **Code Editor** (a VS Code style file list, tabs, problems and preview). A change in one shows in the others (§7).

**Non-goals:** seller JavaScript (rule 9 stands), code on checkout, sign-in, orders or account pages, several themes per store, `layout/` files, ZIP import, GitHub, replacing the product page's buy box (options, quantity and buy buttons stay the store's; sellers can put code sections around it).

**Anti-goals:** a published store changes without Publish; a paste that "succeeds" but silently loses buttons or hides content; another store's data in a block; naming competitors in seller text.

## 2. Approaches considered

| Approach | Trade-off |
|---|---|
| **1. Blocks on today's engine (chosen)** | Reuses code sections, drafts, publish and the live-preview path. Can't change the page layout file |
| 2. Full theme system (F-117) | Complete, but 21–29 engineer-weeks |
| 3. Raw HTML boxes | Quick, but no real products and no fields |

## 3. Engine changes (`packages/store-sections/src/code`)

### 3.1 Cleaner (security boundary)

- Allow `<button>`, always written as `<button type="button">`. Every form attribute (`form*`, `name`, `value`, `popovertarget`, `command*`, `type` as written) is dropped.
- Allow these attributes, with checked values; any other `data-tl-*` is dropped:

| Attribute | Value | Effect (first-party runtime, §3.3) |
|---|---|---|
| `data-tl-action` | `add-to-cart`, `buy-now`, `toggle` | what a click does |
| `data-tl-product` | product id (`[A-Za-z0-9_-]{1,64}`) | the product of `add-to-cart` / `buy-now` |
| `data-tl-target` | an id in the same section, prefixed like `id` | what `toggle` opens |
| `data-tl-cart-count` | empty | its text becomes the cart's item count |

- `href="#x"` stays as written; the runtime resolves it (§3.3).

### 3.2 Liquid data (additive, `LIQUID_API_VERSION` stays 1)

- `menu.links`: the store's navigation pages `[{ title, url, active }]` in the page's language.
- `shop.description`, `shop.phone`, `shop.email`, `shop.whatsapp`, `shop.social` (`[{ platform, url }]`): what the storefront already shows publicly.
- The same values in the editor preview.

### 3.3 Storefront runtime (ecommerce, one client component in `StorefrontShell`)

Delegated listeners on `document`, only for elements inside `.code-node`; no seller script runs.

- `add-to-cart`: the existing cart provider's add, so every server rule (store, stock, minimum) applies. A product that needs a choice (variants, customer fields, a minimum) goes to its product page.
- `buy-now`: the same, then `/cart/checkout`.
- `toggle`: shows or hides the target (`data-tl-open`, `aria-expanded`); Escape closes.
- `a[href^="#"]` inside `.code-node`: scrolls to the element whose id ends with `-x` in any code node.
- `[data-tl-cart-count]`: filled from the cart, hidden at 0. Never in cached HTML (rule 8).
- `/cart` links already open the cart sheet.

Toggled content is hidden only once the runtime has marked it (`data-tl-collapsible`), so it is readable without JavaScript.

## 4. The converter (`src/code/import/`, server only)

`convertHtmlPage(html, options)` gives `{ title, locale, sections[], notes[] }`. Pure apart from the Tailwind compile. Never throws on bad HTML. Caps: 512 KB of input, 20 sections, 5,000 elements, depth 100; over that it is refused with a code.

1. **Input:** strips a Markdown code fence and the chat text around it. Pieces without `<html>` work. React/JSX (`className=`, `export default`) is refused with a clear message and the advice to ask for plain HTML.
2. **Parse** with an HTML parser (no regex parsing).
3. **Sections:** children of `<body>` (through single wrappers such as `#root` or `main`). Each `header`/`nav` is kind `header`, each `footer` is `footer`, the rest `section`. Neighbouring tiny pieces join the section before them. Header and footer start **unticked** (the store has its own).
4. **Body classes** go on a wrapper in each section, without layout ones (`min-h-*`, `h-screen`, `flex`, `grid`, `overflow-*`…); the same for `body`/`html` CSS rules.
5. **CSS:** all `<style>` text, joined. Each section keeps only rules whose class, id and tag names it uses, the keyframes it uses and the variables. `@layer` blocks are unwrapped, nesting is flattened, and `@import`, `@font-face` and the like are dropped and noted. External stylesheets are noted, not loaded.
6. **Tailwind:** when the page loads the Tailwind CDN or uses its classes, each section's classes are compiled on the server with the repo's own Tailwind, with no preflight; `@property` becomes plain defaults, `@layer` and nesting are flattened, so `scopeCss` accepts it. `tailwind.config = {…}` is read by a literal parser (colours, fonts, spacing, radius…), **never evaluated**. Pasted CSS can't use `@plugin`, `@config`, `@source` or `@import`. Output over 32 KB is an issue, never a silent cut.
7. **Scripts** are removed and noted. Content they would have shown stays visible: elements an `IntersectionObserver` reveals get their "shown" class; FAQ question/answer pairs become `<details>`; a menu button that toggled an element becomes `data-tl-action="toggle"`.
8. **Buttons:** `<a>`/`<button>` whose text means buy or add to cart (ar/en list) become product buttons: with a chosen product, `data-tl-action` and the product setting's id; without one, a link to `/products`. Other buttons become links when the page gives a target, else stay `type="button"` and are noted.
9. **Forms:** a form becomes a plain block (its text stays; inputs go), with a note to add the store's form element.
10. **Product grids:** two or more sibling cards with the same shape, each with an image and a price, are offered as **store products**: the first card becomes the Liquid loop over a `product_list` setting (title, image, price, old price, link, button). Off = the cards stay as written.
11. **Fields:** text, images and links become schema settings with their values, up to the schema's 40: headings first, then buttons and links, images, paragraphs, then the rest. What doesn't fit stays in the HTML. Text goes in the language the page is written in (mostly Arabic letters = `ar`); the other language falls back to it. Every literal `{{` or `{%` of the page is escaped.
12. **Icons:** Font Awesome, Lucide and similar `<i>` icons are removed and noted; inline SVG is kept.
13. **Images:** `https` stays; `data:` and relative ones leave the field empty and are noted.
14. **Check:** each file goes through `codeNodeFromFile`; only a section with no blocking issue is offered.

**Notes** are codes with params (`scripts_removed`, `fonts_removed`, `form_removed`, `icons_removed`, `images_missing`, `css_removed`, `buttons_need_link`, …), shown in ar/en. Never raw English.

## 5. Builder (`packages/store-editor`)

- `adapter.code.importHtml(input)` and `adapter.blocks` (`list`, `save`, `rename`, `remove`), only while `code_blocks` is on.
- **Paste code dialog:** paste or drop a file → check → section list with ticks, preview (phone/desktop), product picks, notes → Add. Adding is one undo step. **Copy prompt for ChatGPT** tells the AI our rules (one HTML file, no JavaScript, Tailwind or plain CSS, mobile first, the seller's language, real image links).
- Opens from: the Add panel (top), the "+" between sections, a page section's menu › **Replace with code**, and Pages › Add page › **Paste code** (creates the page, then inserts).
- A normal page pasted into the **Code tab** of a code section offers "Convert it" instead of a list of errors.
- Section menu › **Save to My Blocks**; Add panel › **My Blocks** inserts a copy.
- Pasted sections have no section padding (the pasted CSS brings its own).

## 6. Saved blocks and store parts (`packages/lib/src/store-sites/blocks.server.ts`)

Table `saved_blocks` (0053, unused until now). `block_type`:

| `block_type` | Content |
|---|---|
| `section` | one `SectionInstance` the seller saved (≤ 100 per store) |
| `original_header`, `original_footer` | the part replaced by code, for **Back to original** (one per store) |
| `original_card` | `{ [productList node id]: children }` of the replaced product cards |

- Every query checks the store belongs to the seller (rule 5) and filters by `store_id`. Content goes through the same validator and code checks as a draft.
- **Header/footer:** replacing saves the current one (only if it isn't code already), then saves the chrome with the version check, in one transaction. Back to original puts it back. Applying a template forgets the saved originals.
- **Product card:** a code node replaces the card inside every product list of the **drafts**, in one transaction with every page's version bumped; originals are kept. The `/products` catalog uses the same card, so code nodes also draw on page type `catalog`.
- Everything changes drafts only. Publish is the existing one.

## 7. Edit website: three options on one draft (owner, 2026-12-02)

Owner: "3 options on edit website page, Drag & Drop, UI Blocks, Code Editor … sync seller's store website with the 3 options".

| Option | Route | For |
|---|---|---|
| **Drag & Drop** | `/stores/[storeId]/editor?mode=manual` (today's editor) | everybody |
| **UI Blocks** | `/stores/[storeId]/editor/blocks` | sellers who paste code |
| **Code Editor** | `/stores/[storeId]/editor/code` | developers |

- `/editor` without a mode shows the chooser with the three cards (the AI card stays as "Soon"). The editors' top bar has a switch between them. With `code_blocks` off, nothing changes from today.
- **Sync:** there is one source of truth, the store's draft (`store_pages.draft_content`, `shared_header`, `shared_footer`, `store_design_systems`). All three read and write it through the same services, validator and version checks, so a change made in one is there in the others. Switching saves first. An option left open in another tab notices the newer version (the draft-versions check) and reloads, or asks when it has unsaved changes; it never overwrites. Publish is the same button everywhere.

### 7.1 UI Blocks

```text
┌ Edit website  [Drag & Drop | UI Blocks | Code Editor]   [Preview] [Publish] ┐
│ STORE PARTS                              │  PREVIEW                          │
│  Header         Original  [Change]       │  phone | desktop    ar | en       │
│  Footer         My code ● [Edit][Back]   │                                   │
│  Product card   Original  [Change]       │                                   │
│ PAGE  [Home ▾]                           │                                   │
│  ⠿ Hero         shown  ⋯                 │                                   │
│  ⠿ Glow offer   My code ⋯                │                                   │
│  + Paste code   + Add a block            │                                   │
│ MY BLOCKS   FAQ · Size guide · …         │                                   │
└──────────────────────────────────────────┴───────────────────────────────────┘
```

- Each row: show or hide, move, **Replace with code**, edit its fields, Save to My Blocks, delete (with undo).
- Plain words only; no file names.

### 7.2 Code Editor

```text
┌ Edit website  [Drag & Drop | UI Blocks | Code Editor]   [Preview] [Publish] ┐
│ ▾ theme                │ header.liquid ● │ hero.json ×                       │
│    theme.json          ├────────────────────────┬─────────────────────────────┤
│ ▾ parts                │ editor                 │ preview                     │
│    header.json         │                        │ phone | desktop · ar | en   │
│    footer.liquid       │                        │                             │
│    product-card.liquid ├────────────────────────┴─────────────────────────────┤
│ ▾ pages/home           │ Problems 0                                           │
│    hero.json           │                                                      │
│    glow-offer.liquid   │                                                      │
│ ▾ blocks · faq.liquid  │                                            [Save ⌘S] │
└────────────────────────┴──────────────────────────────────────────────────────┘
```

- **Every** section is a file, which is what makes the sync complete: a code section is `name.liquid`; a Drag & Drop section is `name.json`, its element tree, checked by the same schema and cleaner on save. `theme.json` is the colours, fonts and spacing.
- A file is a view of the draft, not a new copy. File names come from the section's name and are stable while it is open (the tab keeps the section id).
- Tabs with a dirty mark, quick open (Ctrl/⌘P), search in files, save (Ctrl/⌘S) and save all, new section, delete, problems, leave guard, a compare dialog on conflict.
- A `.json` section has **Convert to code** only when an exact conversion exists; v1 has none, so the file offers **Replace with code** instead.
- Phones: the file list is a sheet; editing works.

## 8. Security

- The cleaner stays the only boundary; the converter's output is treated as seller input. New XSS cases cover `button`, `data-tl-*` and converter output.
- The converter runs seller text through a parser, postcss and Tailwind on the server: hard caps, a per-seller rate limit (10 imports a minute) and no network, file or module access.
- `tailwind.config` is parsed as a literal; nothing from the page is ever executed.
- A product id in markup only names what to add; the cart action re-checks it against the request host's store.

## 9. Tasks

| Task | What | After |
|---|---|---|
| F-119a | Design, roadmap, switch | — |
| F-119b | Cleaner, Liquid data, storefront runtime (§3) | a |
| F-119c | Converter (§4) with a corpus of realistic ChatGPT pages | a |
| F-119d | Saved blocks and parts services, header/footer and product card (§6) | a |
| F-119e | Builder: paste dialog, Replace with code, My Blocks (§5) | c, d |
| F-119f | Edit website chooser, top-bar switch and the Code Editor (§7, §7.2) | d |
| F-119g | UI Blocks, with the product card (§7.1) | d, e |
| F-119h | Review, full checks, browser test, docs | all |

## 10. Calls made while designing (owner can override)

1. Header and footer of a pasted page start unticked.
2. New switch `code_blocks`, off until the owner turns it on.
3. The buy box is not replaceable.
4. Pasted photos stay on their original links; moving them into the media library is later work.
5. No AI in the converter, so a paste is free and gives the same result every time.

## 11. As built (2026-12-02)

- The converter runs in a worker thread (`worker-client.server.ts`), never on the dashboard's main thread and with no fallback. The `new Worker(new URL("./worker.ts", import.meta.url), { … })` call must keep that literal form, or the production build starts the TypeScript source and fails.
- About 100 common Lucide and Font Awesome icons are drawn as inline SVG; only unknown ones are removed (§4.12).
- Buy buttons become links that also carry `data-tl-action`, so they work without JavaScript (§4.8).
- In-page links match the exact id, in the same section first (§3.3).
- A replaced header or footer has `props.codePart`. Only those are drawn without the injected logo, phone menu and tools; older all-code headers draw as before. Where code isn't drawn (checkout, orders, account, or `code_sections` off) the store's plain header and footer show.
- The product card from a paste needs a list of at least two cards. A single card is refused, since it would show the same product everywhere.
- UI Blocks saves fields with `saveCodeValues`, which can't change the code.
- Code Editor files are at most 512 KB, and at most 50 problems are shown.
