# tallaby.com page rules

For anyone building a page in `apps/marketing/app/[locale]/(marketing)` (split out of ecommerce 2026-11-19; the old copy in `apps/ecommerce` was deleted 2026-12-03). The design source is the Claude Design project `019e0e12-5b0e-7eca-96d6-6f08dddbbe03`, folder `Marketing Website`. Its files are layout and copy samples; the code decides what is true.

## Tokens and components

- **Tailwind utilities (`marketing.css`):** `text-ink-900/700/600/500/400`, `text-ink-on-dark`, `border-line`, `border-line-strong`, `border-line-soft`, `border-line-kick`, `bg-surface-glass`, `bg-footer-top`, `bg-footer-bar`, `rounded-card-sm` (18), `rounded-card` (24), `rounded-card-lg` (28), `rounded-band` (36), `shadow-soft`, `shadow-raise`, `shadow-stage`, `shadow-cta`, `font-latin`, plus the `teal-*` and `amber-*` scales. In plain CSS: `var(--bg-fog)`, `var(--bg-cta-glow)`, `var(--ring-focus)`, `var(--btn-h)`.
- **Dark mode (2026-11-25):** the site follows the visitor's device, with a System / Light / Dark switch in the footer (next-themes puts `dark` on `<html>`). Colour everything with the tokens above (`text-ink-*`, `bg-surface`, `bg-surface-muted`, `bg-tint`, `bg-tint-strong`, `text-ink-brand`, `border-line*`), which change with the theme, or add a `dark:` variant; never a raw `bg-white`, `text-teal-900` or hex colour on its own. Dark bands (`bg-teal-900`, the footer) stay dark in both themes; check each new page in both.
- **Classes:** `cta-glow` adds the amber glow to a dark box (needs `relative overflow-hidden`). The fog is already on every page under `(site)`.
- **From `components/marketing/site/`:**
  - `layout-primitives`: `Container`, `Section`, `SectionHeading` (`kicker`, `title`, `description`, `centered`; `<em>` in a title turns amber), `Kicker`, `Eyebrow`, `Num`, `Ltr`, `PhotoPlaceholder`
  - `page-hero`: `PageHero` (`eyebrow`, `title`, `lead`, `centered`, `aside`, `children`)
  - `cta-button`: `CtaButton` (`tone`: amber, dark, outline, ghost on dark; `size`: md, sm). For "create your store", use `SignupTrigger` or `SlugClaimForm` from `marketing/signup/signup-trigger.client`.
  - `cta-band`: `CtaBand` (`title`, `body`, `action`), the page's closing band
  - `site-card`: `SiteCard` (`size`, `interactive`, `glass`), `IconTile`
  - `chips`: `Chip` (`selected`), `ChipRow`, `chipClassName` for links
  - `faq-accordion`: `FaqAccordion` (`items`)
  - `breadcrumb`: `Breadcrumb` (`items`; adds Home itself). Pair with `breadcrumbSchema` from `lib/marketing/structured-data.lib` in `JsonLd`.
  - `field`: `Field`, `TextInput`, `TextArea`, `fieldInputClassName`
  - `reveal.client`: `Reveal`, the only scroll entrance. Use it sparingly; it's off under reduced motion.
- Icons come from `lucide-react`. Use logical properties (`ms-`, `ps-`, `start-`) so both directions work. Never add letter-spacing or uppercase to Arabic; use `en:` for English-only type tweaks.
- Don't copy the design's minified CSS. Don't change `packages/ui`, the storefront, checkout, dashboards or any template.
- Keep Server Components by default, and use a `.client.tsx` only for real interaction.

## Messages

- Strings go in `messages/marketing/<group>.ar.json` and `.en.json`, in your page's group: `site`, `home`, `ecosystem` (/ecosystem and the home page's product cards), `partners` (/partners), `pricing`, `plan-pages` (/subscription and /free-plan), `templates`, `blog`, `about`, `careers`, `contact`, `faq`, `legal`, `features`, `integrations`, `compare`, `tools`, `industries`, `keywords`, `followUs`, `invite`, `inviteStop`, `stores`. Edit only your own group. Both files always get the same keys.
- They merge key by key over `messages/ar.json` and `en.json`, and a marketing key wins. Use them with `useTranslations` and `getTranslations` as usual, on server and client, under `(marketing)`.
- Only `(marketing)` sends these to the browser, so a component also used in `(shop)` must keep its strings in the base files. Leave base strings in place: other pages may use them.

## Copy

- Arabic is the default: simple, formal Modern Standard Arabic, short sentences, benefit first. Use هل يمكنني، يمكنك، لا، نعم، البريد الإلكتروني، الهاتف، النطاق، العلامة التجارية، التاجر. Never إزاي، عشان، مفيش، بتاع، إيميل، الجوال، موبايل، البائع، دومين، براند, even where a design file uses them (owner, 2026-11-06: الهاتف for phone, التاجر for the seller).
- Currency is "350 جنيه", never ج.م (owner, 2026-11-06). The editor is "Drag & Drop" in Arabic copy too, never السحب والإفلات (owner, 2026-11-25). Digits go in `Num`, and Latin runs (domains, brands, emails) in `Ltr`.
- English is natural English, not a word-for-word translation. Use sentence case and plain verbs; no em dashes in body copy, no emoji.

## Facts: check the code before keeping a claim

- Tallaby doesn't deliver. Sellers use their own riders or connect their store with shipping companies. Never write "ship with Bosta" or name Bosta alone in general copy; say "connect your store with many shipping companies" / «اربط متجرك بشركات شحن كثيرة» (owner, 2026-12-04). Bosta is named only on its own pages or in a list of what is available now.
- **Live:** Bosta; Wassalha as an upload sheet export (never "send directly"); cash on delivery; the seller's own Paymob and Kashier gateways; Meta Pixel and Conversions API; TikTok and Snapchat pixels (browser pixels, F-103, live 2026-11-22); GA4; GTM; Google Sheets; Shopify import; product feeds.
- **Tallaby Pay is live** (`platform_switches.tallaby_pay_live` on since 2026-11-20, ROADMAP.md F-100): Tallaby's own online payments with no gateway account, for stores selling in EGP. Read the fee from `getTallabyPaySettings` (`packages/lib/src/tallaby-pay/settings.server.ts`, admin-editable), never type it, and show Tallaby Pay only while the switch is on. Don't claim "the customer pays the fee" until migration 0178 is applied.
- **Never present as live:** anything with `availability: "soon"` in `packages/lib/src/integrations/registry.ts` or `status: "coming_soon"` in `packages/apps`, SMS, WhatsApp campaigns or WhatsApp messages for unfinished orders (automatic WhatsApp messages cover placed orders only, F-127), Aramex, J&T, Mylerz, PayPal, digital products, AI assistants' deeper tools, automatic shopper-currency detection (F-61c; selling abroad in the store's own currency is live, F-61b/d/e). The AI Store Builder is on unless `STORE_BUILDER_AI_ENABLED=0` (owner, 2026-11-09; `storeBuilderEnabled()` in `apps/marketing/lib/store-build/intake-request.server.ts`), so gate any claim on that check. Paid ads are being removed.
- **Prices (three plans, EGP only, 2026-12-22):** Free is EGP 2 per order. Plus is EGP 499 and Pro EGP 1,199 a month (since 2026-12-29), no order fee; yearly costs 10 months (EGP 4,990 and EGP 11,990). Limits Free / Plus / Pro: stores 1 / 5 / 10, store languages 2 / 3 / unlimited, team members 2 / 5 / 10, AI credits 120 / 600 / 2,000 a month (given weekly: 30 / 150 / 500, renewed Saturday 00:00 Cairo; copy shows the monthly figure), campaign emails 500 / 3,000 / 10,000 a month. Every price of ours shows in EGP for every visitor, exact and never converted (no USD, SAR, EUR or AED, no "≈"; the wallet is EGP too); only a competitor's USD or SAR price on a compare page is converted to "≈ EGP" at the market rate. In copy use `{orderFee}`, `{basic}`, `{pro}`, `{topUpMin}` and `{topUpMax}`, never typed prices. Extra email and AI credit packs are sold in the dashboard, and their prices aren't stated on tallaby.com (owner's decision, 2026-11-05). Top-ups are EGP 300 to EGP 20,000, with no VAT.
- **Say plainly wherever pricing or "free" comes up:** a seller needs a first top-up of at least EGP 300 within 7 days to keep seeing orders and sending campaigns, and order status messages to customers (email or WhatsApp) are optional and paid per order. The order confirmation, by email and WhatsApp, is free and on for every store (F-127). **App prices are never shown on tallaby.com** (owner, 2026-11-05): say the cost is shown in the dashboard before the seller turns it on, and never call an app free (the order confirmation is the exception). The Free plan card itself carries no top-up note (owner, 2026-12-04); the pricing FAQ says it.
- Don't sell on store counts or other limits without checking `packages/lib/src/plans`. Check `ROADMAP.md` for anything else.
- **No invented proof:** no made-up seller counts, testimonials, ratings, logos, revenue figures or press. Use real data or remove the block, and list it in your report.
- `[يُراجع قبل النشر]` placeholders must be answered from the code or removed, never published.
- Real data stays real: blog posts come from `lib/marketing/blog.data.ts` and bilingual article copy in `messages/marketing/blog.*.json`, templates from the code catalog, and contact and newsletter forms keep their actions. `blog-data.js` and similar files are layout samples.

## Every page

- Metadata and hreflang through `pageMetadata`, an entry in the sitemap, and valid JSON-LD.
- Works at 390px and 1440px, in Arabic RTL and English LTR, with visible keyboard focus and reduced motion respected.
- Images: no people or body-part photos on templates. Copy needed assets from the design project's `assets/`, or use `public/`; report what you can't get.
- Stage your own paths only, never `git add -A`. Commit to `main`; never push.
