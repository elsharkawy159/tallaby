# Liquid library: page header (F-146, plan Task 6)

Mapping of the 10 tree designs in `packages/store-sections/src/designs/page-header/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **10 designs → 1 new kit section (`page-header`) → 9 entries → 1 dropped.**

## 1. What Liquid gives a page header

- **No page title.** The scope has no `page` object (`code/liquid-objects.ts` `LiquidScope`), `request.page_type`
  is only `page`/`product`, and `menu.links[].active` is always false. So the title and the breadcrumb's last
  step are a setting. When the seller picks a category (`collection` setting), its **real** title, photo and
  `products_count` fill the title, the photo and the count unless the seller writes their own.
- The breadcrumb's first step is `routes.root_url` («الرئيسية» / "Home"); an optional middle step is a setting.
- Product photos come from a `product_list` (the store's own products), category tabs from a `collection_list`.

## 2. Distinct structures found

| Structure | Designs |
|---|---|
| Breadcrumb, title, line on the page | page-header |
| On a tinted panel with a round photo | page-banner, page-promo |
| A wide photo with a paper title plate | page-image |
| Title with link chips | page-subcategories (chips with small photos), page-toolbar (ruled bar: title + count, chips) |
| Title beside the store's products | page-brand (brand band, giant title, 3 product photos), page-split (words beside 3 staggered photos) |
| Centred with the store's categories as tabs | page-centered |
| Product count in a big circle | page-count |

## 3. Kit section `page-header` (new, `sections/page-header.ts`)

| id | type | options / default |
|---|---|---|
| `layout` | select | `plain` \| `panel` \| `image` \| `chips` \| `brand` \| `centered` \| `split` \| `toolbar` \| `count` |
| `tone` | select | `page` \| `shelf` \| `brand` |
| `collection` | collection | fills title, photo and count |
| `title` | text | the `h1` (and the breadcrumb's last step, `aria-current="page"`) |
| `line`, `button`, `link` | textarea/text/url | the link is an underlined arrow link |
| `show_crumbs`, `crumb`, `crumb_link` | checkbox/text/url | default on, no middle step |
| `image`, `image_alt` | image_picker/text | `panel` (circle) and `image` (wide) only |
| `show_count`, `count_label`, `count_word` | checkbox/text/text | `[count] منتج`; only from a picked category, in `brand`, `toolbar`, `count` |
| `items` | product_list | newest 3, `brand` and `split` |
| `categories` | collection_list | all, 6, `centered` |

Block `chip` (`max_blocks` 8): `label`, `link`, `image` (small round photo); a chip without label or link is
skipped. With no title, line, photo or chip the section draws nothing. One `h1`. `data-setting` on the title (both
places), line, link text, photo, count, crumb and every chip's label and photo.

## 4. Mapping

| Design | Entry id | Preset |
|---|---|---|
| page-header | `page-header` | `plain`; «من نحن», «تعرّف على متجرنا ومنتجاتنا.» |
| page-banner | `page-banner` | `panel`; middle crumb «المتجر» → `/products`, «كل المنتجات», line, `image: stock:photo:2` |
| page-image | `page-image` | `image`; same words, `image: stock:photo:0` |
| page-subcategories | `page-subcategories` | `chips`; «كل المنتجات», chips «وصل حديثًا» (`?sort=newest`), «الأكثر مبيعًا» (`?sort=popularity`), «كل المنتجات», photo slots 0–2 |
| page-toolbar | `page-toolbar` | `toolbar`; «كل المنتجات», the same three chips without photos |
| page-brand | `page-brand` | `brand, tone: brand`; «كل المنتجات», line, newest 3 products |
| page-split | `page-split` | `split`; «منتجات مختارة», line, «الأكثر مبيعًا» → `/products?sort=popularity`, newest 3 products |
| page-centered | `page-centered` | `centered`; «كل المنتجات», line, all categories (6) |
| page-count | `page-count` | `count`; «كل المنتجات», line; the circle appears once the seller picks a category |
| page-promo | — | **dropped**: "Up to 30% off" and a coupon code (`SALE30`), offers a template may not make (template-copywriter §4, `OFFER_COPY`). Its panel is the `panel` layout; sales headers belong to the promotions category. |

## 5. Decisions and risks

1. **Counts are never typed.** The trees' «٢٤ منتج» and «٦ جديدة هذا الأسبوع» were made-up numbers; the count is
   `collection.products_count` or nothing, and the "new this week" chip is gone. A preset cannot pick a store's
   category, so `page-count` shows the plain header until the seller picks one (its card picture will look plain).
2. **Chips** go only to routes every store has; the trees' «العروض», «هدايا», «إكسسوارات», «عليه خصم», «تحت ٥٠٠ ج.م»
   assumed categories, sales or price filters a store may not have.
3. **Photo first paint.** The header photo is `loading="eager"` (it is at the top of the page).
4. **No JavaScript, no motion** beyond the chip border hover (reduced motion turns it off).
