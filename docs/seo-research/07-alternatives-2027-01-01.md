# Alternatives pages: competitor facts, 2027-01-01

The sources behind `/alternatives/*` and `/compare` on tallaby.com (ROADMAP.md F-213). In code each fact is a cell in `apps/marketing/lib/marketing/compare.lib.ts` with its source and the day it was read. After 90 days a page with old facts turns noindex and a test fails: read the sources again, then move the dates. EasyOrders, Shopify, WooCommerce, ExpandCart, Salla and Zid still hold facts read on 2026-11-10 (only their prices, except Shopify's, were moved to 2027-01-01), so they **run out after 2027-02-08**. The five new platforms run out after 2027-04-01.

## Prices re-read for the older competitors

| Held number | Status | Source | Snippet |
|---|---|---|---|
| EasyOrders $0.04 per order | HOLDS | https://www.easyorders.eg/pricing.md | "$0.04 /4 سنت لكل طلب" |
| EasyOrders Pro $100/month | HOLDS | same | "$100 / شهرياً" |
| EasyOrders activation $5, once, stays as balance | HOLDS, **change the source** | https://www.easyorders.eg/en/create-ecommerce-store-with-ai and https://www.easyorders.eg/create-ecommerce-store-with-ai.md | "Top up your wallet with $5" / "اشحن المحفظة بقيمة 5 دولار" |
| Shopify Basic $27, Grow $72, billed monthly | HOLDS | https://www.shopify.com/eg/pricing | "الدفع شهريًا Basic: $ 27 USD/شهريًا Grow: $ 72" |
| Shopify Advanced $399, billed monthly | HOLDS | same | "٣٩٩" monthly, "٣٥٩" on yearly billing |
| Shopify Basic third-party payment fee 2% | HOLDS | same | "%2 لمزودي دفع من جهات خارجية" |
| WooCommerce typical cost $25–$350/month | HOLDS | https://woocommerce.com/pricing/ | "$25 – $350/month for most stores" |
| ExpandCart Standard 599 EGP/month | HOLDS | https://expandcart.com/ar/الاسعار/ | "ستاندرد … 599 جنية / الشهر" |
| ExpandCart Ultimate 4,599 EGP/month | HOLDS | same | yearly 45,999 |
| Salla Plus 99 SAR, Pro 299 SAR/month | HOLDS, **change the source** | https://salla.com/ar-sa/plans | "سلة بلس بـ 99 ر.س شهريًا أو 990 ر.س سنويًا" |
| Zid Egypt Rise 1,128.60 EGP/month | HOLDS | https://zid.eg/ar/pricing/ | "packagePriceMonthly 1,128.60" (page data) |
| Zid Egypt Growth 3,408.60 EGP/month | HOLDS | same | yearly billing: 2,840.50 a month |

**Two sources to fix.** The Arabic pricing page cited for the EasyOrders activation no longer states the amount. The cited help.salla.sa URL now opens a renewal article with no prices.

**Every number could be opened.** Shopify's yearly-billed prices are $24 / $65 / $359. Shopify shows prices by location, so re-read from an Egyptian connection before quoting: a search summary mentioned $19 for Egypt, which I did not see on the page.

Useful for the new pages:
- **Vondera**: 799 / 999 / 1,499 EGP a month, 7-day trial, no free plan, 0% commission. Source: https://www.vondera.app/llms.txt
- **YouCan** (its llms.txt only, page blocked): $2 activation balance; pay as you go at 0.5% on COD and 1% online for the first $5,000 of sales, then 0.25% / 0.5%; subscriptions $29 to $229 a month.

Method: curl of the raw page. Wix /plans was read in a browser (prices load by script), and Squarespace help articles through WebFetch (curl blocked), so re-open those before quoting word for word. Curl snippets were string-matched against the saved page, ignoring case and punctuation.

Status is about the row's feature: for egpPricing "n" = not in EGP; for salesShare and gatewayFees "n" = no fee; for limits "n" = no product limit.

For some "n" rows (arabicAdmin, egyptGateways) the evidence is a published list without Arabic or Egypt: word them as "not listed", not "impossible".

## Vondera

| row | status | fact | source | snippet |
|---|---|---|---|---|
| freePlan | n | No free plan, only a 7-day trial. | https://www.vondera.app/llms.txt | "There is no free plan." |
| monthly | y | Launch EGP 799, Growth EGP 999, Scale EGP 1,499 a month (monthly billing). | https://www.vondera.app/en/pricing | "Launch at 799 EGP per month, Growth at 999 EGP per month" |
| salesShare | n | No percentage of sales on any plan. | https://www.vondera.app/en/pricing | "Vondera doesn't take a percentage of your sales on any plan." |
| yearly | y | EGP 9,599 / 11,999 / 17,999 a year; paying yearly adds 2 free months (14 for 12). | https://www.vondera.app/llms.txt | "799 EGP/month or 9,599 EGP/year" |
| trial | y | 7 days free, on the Launch plan. | https://www.vondera.app/en/pricing | "You can try the Launch plan free for 7 days" |
| gatewayFees | n | Nothing on top of your own gateway; the gateway bills you. VPay (own gateway) costs from 2% + EGP 2. | https://www.vondera.app/en/integrations/paymob | "Vondera takes no percentage of your sales on any plan." |
| limits | n | Unlimited products and orders, from Launch. | https://www.vondera.app/en/pricing | "Unlimited products & orders" |
| noCode | y | Built without code. | https://www.vondera.app/en/ecosystem/vstore | "No code, no designer." |
| dragDrop | y | Edit content by drag and drop. | https://www.vondera.app/en/ecosystem/vstore | "edit colors, images and content by drag-and-drop, and publish" |
| import | y | Imports products from Shopify, WooCommerce, Easy Orders, Wuilt and more. Past orders do not move. | https://www.vondera.app/en/help/import-data | "It works with Shopify, WooCommerce, Easy Orders, Wuilt, Taager" |
| domain | p | Your own domain needs Growth (EGP 999) or Scale; Launch has a yourname.vondera.io address. | https://www.vondera.app/llms.txt | "Using a custom domain needs Growth or Scale." |
| arabicAdmin | y | The dashboard and mobile app work in Arabic or English. | https://www.vondera.app/en/help/vondera-mobile-app | "as the dashboard, in Arabic or English" |
| multiStore | p | You can create and switch between several stores; the price of an extra store is unverified. | https://www.vondera.app/en/help/search-and-shortcuts | "Switch to another store, or click" |
| staff | p | 3, 5 or 15 team members by plan. | https://www.vondera.app/llms.txt | "3 team members" |
| templates | y | 20+ ready themes, free and paid. | https://www.vondera.app/en/ecosystem/vstore | "20+ professional themes designed for different niches" |
| bilingual | p | Arabic and English store with a switcher; the plan table leaves it out of Launch. | https://www.vondera.app/en/help/website-language | "With both on, customers can switch between them" |
| cod | y | Cash on delivery on every plan. | https://www.vondera.app/en/pricing | "Cash on delivery checkout" |
| fakeOrders | p | Trust score, spam protection and deposits; the plan table puts the risk system and spam protection on Scale only. | https://www.vondera.app/en/help/order-trust-score | "The Trust Score tells you how risky an order looks before you ship" |
| egyptGateways | p | Paymob, Fawry, Kashier, Geidea and more, from Growth. Launch has VPay and COD. | https://www.vondera.app/llms.txt | "Paymob, Fawry, Kashier, Geidea, OPay or PayTabs (Growth and Scale)" |
| transfer | p | Manual InstaPay or bank transfer with a receipt you check yourself; Growth and up per the plan table. | https://www.vondera.app/en/help/manual-payment-methods | "Payments made with manual methods are not checked automatically." |
| wallets | y | Mobile wallets through VPay on paid plans. | https://www.vondera.app/en/help/vpay | "your customers can pay at checkout by card, mobile wallet or Fawry" |
| installments | p | Comes from the connected gateway (its guide lists valU, Souhoola and Aman under Paymob); needs Growth. | https://www.vondera.app/en/egypt/payment-gateway | "valU, Contact, Souhoola, Fawry, Aman, Masary" |
| egyptCarriers | p | Bosta, Aramex, J&T, Mylerz, ShipBlu, Turbo, from Growth. | https://www.vondera.app/llms.txt | "Courier integrations also start on Growth." |
| bosta | p | Built-in Bosta connection by API key, from Growth. | https://www.vondera.app/en/integrations/bosta | "links Bosta to your store with an API key" |
| abandoned | p | Abandoned cart recovery (email and WhatsApp) is on Scale, EGP 1,499. | https://www.vondera.app/llms.txt | "everything in Growth, plus abandoned cart recovery" |
| email | y | Email campaigns in the dashboard; plan limits unverified. | https://www.vondera.app/en/help/email-campaigns | "Go to Marketing › Campaigns, click New campaign" |
| feeds | p | Feed links for Meta, TikTok and Google; the plan table puts Meta catalog sync on Scale. | https://www.vondera.app/en/help/product-catalogs | "Meta catalog, TikTok catalog and Google catalog" |
| landingPages | p | One-product landing pages with an order form, from Growth. | https://www.vondera.app/llms.txt | "and offers after the order. From the Growth plan." |
| apps | y | An App Store with shipping, payment and marketing apps. | https://www.vondera.app/en/appstore | "Enable shipping, payments, design and add-on apps for your store" |
| aiImages | y | AI product photos through the Photo Studio AI app; first 4 free, then EGP 449 for 50. | https://www.vondera.app/en/help/app-photo-studio-ai | "The first 4 photos are free, and packs start at 449 EGP" |
| aiAssistant | p | vPal answers questions and prepares changes, but is opening to stores in stages. | https://www.vondera.app/llms.txt | "It is opening to stores in stages." |
| aiStoreBuilder | y | AI drafts the store from a description of the business. | https://www.vondera.app/en/create-online-store | "Vondera drafts your store with AI" |
| pos | y | A till app for iPhone, iPad, Android and Sunyard S200. | https://www.vondera.app/en/ecosystem/vpos | "Vondera POS is the till app for a physical shop." |
| mobileApp | y | Merchant app for iPhone and Android. | https://www.vondera.app/en/help/vondera-mobile-app | "Download Vondera from the App Store or Google Play" |
| support | p | Live chat, WhatsApp, email or call, 11 AM to 7 PM, Friday off; channels depend on plan. | https://www.vondera.app/en/help/getting-help | "11 AM to 7 PM Egypt time, with Friday off" |
| egpPricing | y | Plans are priced in EGP for Egypt. | https://www.vondera.app/en/pricing | "Prices in EGP are for stores in Egypt." |
| availableInEgypt | y | Egyptian company, Egypt is its first market. | https://www.vondera.app/llms.txt | "Based in Cairo, Egypt" |

**Unverified:** orderFee, aiProductCopy

**Contradictions and cautions**
- Plan names differ: Launch / Growth / Scale on the pricing page, Startup / Plus / Pro in the help centre.
- "All plans" wording hides plan limits. Payment gateways, couriers, own domain, landing pages and manual InstaPay start at Growth (EGP 999); abandoned cart and the risk system are Scale (EGP 1,499).
- Meta catalog: the pricing table says Scale only, while the help page describes feed links without naming a plan.
- App Store page shows "0+ apps" in raw HTML (a counter); do not quote an app count from it.

**Does better:** (1) its own gateway, VPay, that an individual can join with a national ID; (2) a POS till app; (3) a large integration list: Egyptian couriers and gateways plus dropshipping (Taager, Safka, CJ).

**Honest reasons to look elsewhere:** no free plan; 7-day trial; a real COD-with-courier setup starts at EGP 999 a month; abandoned cart needs EGP 1,499.

## Wuilt

| row | status | fact | source | snippet |
|---|---|---|---|---|
| freePlan | y | Online stores are free for life for Egyptian customers. | https://wuilt.com/en/faqs | "Egyptian Wuilt customers will have free online stores for life!" |
| monthly | n | No monthly plans. The store is free in Egypt; website (not store) plans are billed yearly. | https://wuilt.com/en/pricing | "100% Free. Forever" |
| yearly | p | Websites only: EGP 1,250 / 7,500 / 10,500 / 17,500 a year. Stores outside the Egypt offer: $200 a year. | https://wuilt.com/en/pricing | "EGP 7,500" |
| trial | y | 7-day free trial for paid products (other pages say 14, see contradictions). | https://wuilt.com/en/pricing | "You can try Wuilt completely for 7 days free" |
| noCode | y | No coding or design skills needed. | https://wuilt.com/en/e-commerce | "build a professional store without knowing how to code or design" |
| dragDrop | n | By choice: you pick ready sections instead. Said about the website builder on the home page. | https://wuilt.com/en/home | "without the hassle of drag & drop" |
| domain | y | Connect your own domain; whether it costs extra on the free store is unverified. | https://wuilt.com/en/e-commerce | "Easily connect your domain" |
| arabicAdmin | y | Arabic editing panel. | https://wuilt.com/ | "لوحة تعديل عربية، سهلة وبسيطة" |
| templates | y | Store templates exist; no count published. | https://help.wuilt.com/en/updates/new-templates-to-improve-your-stores-design | "With these new templates, you can enhance user experience" |
| bilingual | y | Arabic and English by default, plus French and Turkish. | https://wuilt.com/en/faqs | "We support Arabic and English by default" |
| cod | y | Cash on delivery money lands in Wuilt Wallet when you ship with Wuilt Shipments. | https://wuilt.com/shipments | "فلوس الدفع عند الاستلام بتنزل تلقائيًا في محفظتك" |
| egyptCarriers | y | Aramex, Mylerz, Bosta and others through Wuilt Shipments, with no minimum. | https://wuilt.com/shipments | "أرامكس، مايلرز، وبوسطة وغيرهم" |
| bosta | y | Ship with Bosta from the store, no contract or minimum. | https://help.wuilt.com/en/wuilt-news/new-ship-with-bosta-to-all-egyptian-governorates | "you can link Bosta directly from your store and track your shipments" |
| apps | y | A free App Center. | https://help.wuilt.com/en/updates/your-store-now-has-a-full-app-center | "Launching a free App Center" |
| mobileApp | p | The store can be managed from a phone; a native merchant app is unverified. | https://wuilt.com/en/e-commerce | "You can even create and manage it from your phone." |
| support | y | Live chat, phone calls or online meetings, described as any time. | https://wuilt.com/en/e-commerce | "through live chat, phone calls or online meetings" |
| egpPricing | y | Website plans show EGP prices; the store is free. | https://wuilt.com/en/pricing | "EGP 1,250" |
| availableInEgypt | y | The free store offer is for Egyptians. | https://wuilt.com/en/e-commerce | "This exclusive offer is just for Egyptians" |

**Unverified:** orderFee, salesShare, gatewayFees, limits, import, multiStore, staff, fakeOrders, egyptGateways, transfer, wallets, installments, abandoned, email, feeds, landingPages, aiProductCopy, aiImages, aiAssistant, aiStoreBuilder, pos

**Contradictions and cautions**
- Store price: free for life in Egypt (pricing, e-commerce, FAQ), and the same FAQ gives $200 a year for others. Do not tell Egyptian sellers it costs $200.
- Trial: 7 days on the pricing page, 14 days on https://wuilt.com/en/home and in one FAQ answer.
- Website plan prices: cards show Premium $150 and Business $210, the comparison table lower down shows $99 and $150.
- The EGP prices above are for WEBSITES, not stores.
- Carrier and wallet features are Egypt only and go through Wuilt Shipments.
- Sales commission, COD fee and payment gateway names: nothing readable found today. The help centre articles return 404 and some landing pages return error 526. The Nov 2026 note "no sales commission" was not re-confirmed.

**Does better:** (1) a store that is free for life in Egypt, hard to beat on price; (2) couriers with no contract or minimum order, COD paid into one wallet; (3) also builds company websites, with a separate design studio.

**Honest reasons to look elsewhere:** fees for its payment and COD services are not published where we could find them; no drag and drop (section based); no AI tools found on the pages read (absence only, do not publish as a "no").

## YouCan

| row | status | fact | source | snippet |
|---|---|---|---|---|
| freePlan | p | Pay as you go has no monthly price, but it charges a share of sales once you reach $5,000, including those first $5,000. | https://youcan.shop/en/pricing | "Pay as you go has no monthly price" |
| monthly | y | $29, $49, $89, $149 and $229 a month (monthly billing, USD). | https://youcan.shop/llms.txt | "Solopreneur: $29 per month or $290 per year." |
| salesShare | p | 0% on subscriptions within limits. Pay as you go: COD 0.5% then 0.25%; online 1% then 0.5% (rates change above $5,000). | https://youcan.shop/en/pricing | "charged at 0.5% for cash on delivery and 1% for online payments" |
| yearly | y | $290, $490, $890, $1,490, $2,290 a year (2 months free). | https://youcan.shop/en/pricing | "2 months free" |
| trial | p | No timed trial. Sign-up is free; activating a store needs $2 of credit toward invoices. | https://youcan.shop/en/pricing | "The $2 isn’t a charge, it’s added to your store balance" |
| gatewayFees | p | None on a subscription within limits; Pay as you go takes 1% then 0.5% of online payments. Stripe etc. charge separately. | https://youcan.shop/en/pricing | "Payment providers like Stripe charge their own processing fees" |
| limits | p | Unlimited products. Fee-free orders a month: 3,500 / 7,000 / 21,000; the store keeps selling past them, with fees. | https://youcan.shop/en/pricing | "Solopreneur covers up to $50K in sales and 3,500 orders a month" |
| noCode | y | No code needed. | https://youcan.shop/en/faq | "No code needed." |
| dragDrop | y | Drag sections in the visual editor. | https://youcan.shop/en/themes | "Drag sections, swap images and edit text" |
| domain | y | Up to 6 own domains per store, or buy one. | https://youcan.shop/en/faq | "You can connect up to 6 custom domains to each store" |
| multiStore | p | Many stores from one login, each with its own plan; Unlimited ($229) covers 3. | https://youcan.shop/en/pricing | "Each store has its own plan, unless you’re on Unlimited." |
| staff | p | 1, 3, 6 or 19 staff accounts by plan. | https://youcan.shop/en/faq | "Subscription plans include 1 to 19 staff accounts" |
| templates | y | 9 named themes, all free. | https://youcan.shop/en/themes | "Every theme is free to use with your YouCan store." |
| bilingual | p | Every theme comes in Arabic, French and English with right-to-left; one store running two languages at once is unverified. | https://youcan.shop/en/themes | "Every theme comes in Arabic, French and English" |
| cod | y | Cash on delivery built in. | https://youcan.shop/en/checkout | "Paid in cash to the courier, on delivery." |
| fakeOrders | y | Suspicious orders are flagged. | https://youcan.shop/en/checkout | "Suspicious orders flagged on arrival" |
| egyptGateways | n | The named payment list is COD, YouCan Pay, Stripe, PayPal and custom instructions: no Egyptian gateway. | https://youcan.shop/en/checkout | "Cash on delivery, YouCan Pay, cards through Stripe and PayPal." |
| transfer | p | A custom payment with your own instructions (bank transfer); InstaPay is not named. | https://youcan.shop/en/checkout | "like a bank transfer with your own instructions" |
| egyptCarriers | n | You ship with your own courier; its courier service is for Morocco. | https://youcan.shop/en/faq | "In Morocco, YouCan Ship lets you pick from local delivery companies" |
| abandoned | y | Up to four reminder emails. | https://youcan.shop/en/checkout | "Up to four emails bring shoppers back to checkout." |
| landingPages | y | One-product pages with an order form. | https://youcan.shop/en/features | "Build a landing page for any product with the page builder" |
| apps | y | An app marketplace. | https://youcan.shop/en/help/youcan-apps | "YouCan's app marketplace provides powerful integrations" |
| aiProductCopy | y | Mochi writes product descriptions. | https://youcan.shop/en/mochi | "it adds your products, writes your descriptions" |
| aiImages | y | Mochi turns phone photos into studio shots. | https://youcan.shop/en/mochi | "turns phone photos into studio shots" |
| aiAssistant | y | Mochi, on every plan. Its help page (/en/help/ai-mouchi) says it takes requests in Arabic. | https://youcan.shop/en/mochi | "Mochi is an AI agent built into YouCan" |
| aiStoreBuilder | p | Mochi creates products, redesigns the store and builds landing pages inside an existing store. | https://youcan.shop/en/mochi | "It creates products, redesigns your store and builds landing pages" |
| support | y | Team says it is available 24/7, by ticket; VIP priority on Premium and Unlimited. | https://youcan.shop/en/help/contact-support | "a support team available 24/7" |
| egpPricing | n | Prices are in US dollars. | https://youcan.shop/llms.txt | "Prices are in US dollars." |

**Unverified:** orderFee, import, arabicAdmin, wallets, installments, bosta, email, feeds, pos, mobileApp, availableInEgypt

**Contradictions and cautions**
- "Pay nothing until you've sold $5,000" is deferred, not waived: the first $5,000 is billed once reached ($25 at the COD rate).
- The features page says "Unlimited orders. No caps", while plans have monthly limits past which fees apply.
- The Unlimited plan now covers up to 3 stores (the Nov 2026 notes said 5).
- llms.txt and the pricing page agree on all prices.
- YouCan started returning a bot check (429) late in the session, so availableInEgypt, arabicAdmin, mobileApp and import stayed open. No page read bars Egypt.
- Sources are the normal page URLs; text was read from their .md versions, except pricing and help.

**Does better:** (1) Mochi AI on every plan, in Arabic too; (2) free themes, landing pages and abandoned checkout emails on every plan; (3) no monthly price on Pay as you go, and very low rates.

**Honest reasons to look elsewhere:** prices in US dollars; no Egyptian gateway in its payment list; its own card gateway and courier service are Moroccan; its Stripe help page says Stripe is meant for companies.

## Wix

| row | status | fact | source | snippet |
|---|---|---|---|---|
| freePlan | p | Free site, but it cannot take payments; selling starts with Core. | https://www.wix.com/plans | "Creating your own website is free." |
| monthly | y | Light $17, Core $29, Business $39, Business Elite $159 a month, billed YEARLY, before tax (served to an Egyptian IP). Month-to-month price unverified. | https://www.wix.com/plans | "Displayed prices are for yearly subscriptions, paid in full" |
| trial | p | No timed trial found: free site plus a 14-day money-back guarantee. | https://www.wix.com/plans | "14-day money-back guarantee" |
| limits | p | Up to 50,000 products and 1,000 variants each. Order limit unverified. | https://support.wix.com/en/article/wix-stores-limits-recommended-guidelines | "You can upload up to 50,000 products" |
| noCode | y | No-code design and AI. | https://www.wix.com/plans | "No-code design features" |
| dragDrop | y | Drag-and-drop editor. | https://www.wix.com/plans | "customize every detail with the drag-and-drop editor" |
| import | y | From Shopify or WooCommerce through the Aria assistant, or by CSV. | https://support.wix.com/en/article/wix-stores-migrating-from-shopify-woocommerce-and-wordpress-to-wix-stores | "Want to move your store from Shopify, WooCommerce and WordPress to Wix?" |
| domain | y | Own domain on paid plans, free for the first year on them. | https://www.wix.com/plans | "With a Premium plan you can connect your own domain" |
| arabicAdmin | n | Arabic is not in the list of account and editor languages. | https://support.wix.com/en/article/languages-available-in-wix | "both your account and editor, in English, Spanish, Portuguese, French" |
| staff | p | 2, 5, 10 or 100 site collaborators by plan. | https://www.wix.com/plans | "5 site collaborators" |
| templates | y | 2,000+ website templates. | https://www.wix.com/website/templates | "Choose from 2,000+ website templates." |
| bilingual | p | Multilingual sites in 180+ languages, but right-to-left is set element by element. | https://support.wix.com/en/article/wix-multilingual-request-additional-rtl-capabilities | "like the menu, text, images to be RTL per language" |
| cod | y | Manual payment titled Cash on delivery, on plans that take payments. | https://support.wix.com/en/article/setting-up-manual-offline-payments | "Cash payment, Offline payment or Cash on delivery." |
| egyptGateways | p | Egypt list: PayPal, Kashier, Paymentwall, Skrill. No Paymob or Fawry. Kashier rate shown: 2.85% + EGP 3. | https://support.wix.com/en/article/available-payment-providers-in-your-country | "Kashier Payment Solutions" |
| transfer | p | You can write your own offline payment instructions; InstaPay is not named. | https://support.wix.com/en/article/setting-up-manual-offline-payments | "You can instruct customers how to pay you" |
| abandoned | y | Abandoned cart emails. | https://www.wix.com/ecommerce/online-store | "send abandoned cart emails" |
| email | y | Email marketing built in. | https://support.wix.com/en/article/wix-stores-an-overview-of-store-features | "Create integrated email marketing campaigns" |
| feeds | y | Google Shopping is a sales channel; other feeds not checked. | https://support.wix.com/en/article/wix-stores-an-overview-of-store-features | "Google Shopping" |
| landingPages | y | A landing page builder. | https://www.wix.com/landing-page-builder | "Free Landing Page Builder" |
| apps | y | Wix App Market. | https://www.wix.com/app-market | "Wix App Market" |
| aiProductCopy | y | AI writes product descriptions. | https://www.wix.com/ecommerce/website | "generate descriptions that boost conversions" |
| aiImages | y | AI turns product photos into studio shots. | https://www.wix.com/ecommerce/website | "turn any product photo into a studio-quality packshot" |
| aiAssistant | y | Aria, an AI assistant in the dashboard. | https://support.wix.com/en/article/wix-stores-migrating-from-shopify-woocommerce-and-wordpress-to-wix-stores | "Ask Aria, the AI assistant in your Wix dashboard" |
| aiStoreBuilder | y | Builds a storefront from a description. | https://www.wix.com/ecommerce/website | "Describe your business and generate a unique site" |
| pos | n | Wix POS is only for the US, Canada and the UK. | https://www.wix.com/pos | "Wix POS is currently available to U.S.-, Canada-, and U.K.-based users" |
| mobileApp | y | Store tasks such as abandoned carts can be run in the Wix app. | https://support.wix.com/en/article/wix-stores-setting-up-and-managing-abandoned-carts | "Go to your site in the Wix app." |
| support | p | 24/7 help chat; experts by chat, phone or email depending on language. Arabic is not in the phone and chat hours list. | https://support.wix.com/en/article/contacting-wix-customer-care-for-support | "Describe your issue in a chat to get help right away, 24/7." |
| egpPricing | n | An Egyptian visitor sees US dollars. | https://www.wix.com/plans | "$ 29/ mo" |
| availableInEgypt | p | Egypt has payment providers, but Wix Payments does not cover Egypt. | https://support.wix.com/en/article/about-wix-payments | "Wix Payments is not yet available in all countries." |

**Unverified:** orderFee, salesShare, yearly, gatewayFees, multiStore, fakeOrders, wallets, installments, egyptCarriers, bosta

**Contradictions and cautions**
- Raw HTML of /plans shows $17.77 / 29.77 / 39.77 / 159.77 "includes GST"; the rendered page in Egypt shows $17 / 29 / 39 / 159 before tax. Use the rendered prices.
- These are yearly-billing prices. Never present them as month-to-month.
- The number of payment providers differs: "100+" in the help centre, "80+" on the store page.
- No Wix sales fee is stated on the pages read, but no explicit "0%" was found either, so salesShare and gatewayFees stay unverified.
- CSV files with Arabic text "may not upload correctly" unless saved a certain way: https://support.wix.com/en/article/wix-stores-importing-products-from-another-ecommerce-platform

**Does better:** (1) 2,000+ templates and free-form design; (2) broad AI: site builder, photos, text, Aria; (3) more than stores: bookings, events, restaurants, blogs.

**Honest reasons to look elsewhere:** no Arabic in the dashboard languages; right-to-left needs manual work; priced in dollars and paid a year up front for the shown price; only four listed providers for Egypt, without Paymob or Fawry; Wix Payments and POS do not cover Egypt.

## Squarespace

| row | status | fact | source | snippet |
|---|---|---|---|---|
| freePlan | n | No free plan. | https://www.squarespace.com/pricing | "Squarespace doesn't offer a free plan" |
| monthly | y | Basic $19, Core $27, Advanced $36 month to month; $12 / $17 / $25 a month if paid yearly (served to an Egyptian IP). | https://www.squarespace.com/pricing | "Free for 14 days. Pay annually to save up to 36%." |
| salesShare | p | 2% of online store sales on Basic; 0% on Core and Advanced. | https://www.squarespace.com/pricing | "2% online store transaction fee" |
| yearly | y | About $144 / $204 / $300 a year (12 x the annual rate, our arithmetic). | https://www.squarespace.com/pricing | "$12/mo" |
| trial | y | 14 days, no card. | https://www.squarespace.com/pricing | "Every Squarespace website starts with a 14-day free trial." |
| limits | n | Unlimited products. Order limit unverified. | https://www.squarespace.com/pricing | "There's no limit to the number of products and services you can sell" |
| dragDrop | y | Drag-and-drop editor (Fluid Engine). | https://www.squarespace.com/pricing | "Drag-and-drop editor" |
| import | y | Shopify products by CSV. | https://support.squarespace.com/hc/en-us/articles/37949513737229-Moving-from-Shopify-to-Squarespace | "You can import products from your Shopify site by downloading them as a .csv." |
| domain | y | Own domain on every plan; first year free when paid yearly. | https://www.squarespace.com/pricing | "you can attach unlimited domains to any website plan" |
| arabicAdmin | n | The account languages do not include Arabic. | https://support.squarespace.com/hc/en-us/articles/360000177507-Changing-your-account-and-site-language | "(list read via WebFetch: Dutch, English, French, German, Italian, Japanese, Korean, Portuguese, Spanish, Turkish)" |
| staff | p | 2 contributors on Basic, unlimited on Core and Advanced. | https://www.squarespace.com/pricing | "Unlimited contributors" |
| templates | y | Designer templates on every plan; total count unverified. | https://www.squarespace.com/pricing | "Designer templates to fit every need" |
| bilingual | n | No built-in right-to-left text, so an Arabic store needs workarounds. Weglot can translate sites. | https://support.squarespace.com/hc/en-us/articles/360000308127-Writing-in-your-language | "There isn't currently a built-in way to add right-to-left (RTL) text" |
| egyptGateways | n | Processors are Squarespace Payments, Stripe and PayPal; Squarespace Payments does not list Egypt. | https://www.squarespace.com/payments | "businesses based in the United States, UK, Canada, France, Ireland, Germany" |
| abandoned | y | Automatic reminder emails, marked Included. | https://www.squarespace.com/pricing | "Send automated email reminders to customers who abandon the checkout process" |
| email | p | Email Campaigns is a separate product; price not checked. | https://www.squarespace.com/pricing | "Email Campaigns" |
| feeds | p | Facebook catalog on all plans; Google Shopping not on Basic. | https://www.squarespace.com/pricing | "Connect with Facebook to sync your product catalog." |
| apps | y | Third-party Extensions. | https://www.squarespace.com/pricing | "Squarespace Extensions are a collection of third-party tools" |
| aiProductCopy | y | AI text works in product descriptions. | https://support.squarespace.com/hc/en-us/articles/16282290976013-Using-Squarespace-AI | "Product descriptions" |
| aiImages | y | Image Studio makes and edits images, using AI credits. | https://support.squarespace.com/hc/en-us/articles/16282290976013-Using-Squarespace-AI | "generate images based on prompts" |
| aiStoreBuilder | y | Blueprint AI helps build the site. | https://support.squarespace.com/hc/en-us/articles/16282290976013-Using-Squarespace-AI | "You can use Squarespace AI to help you build a site." |
| pos | n | POS payment processing is for the US and UK only. | https://www.squarespace.com/pricing | "Point of Sale system (available in the U.S. and U.K.)" |
| mobileApp | y | iOS and Android app for orders and inventory. | https://www.squarespace.com/payments | "Track orders, inventory, and more with the Squarespace app." |
| support | p | 24/7 by email, live chat in set hours; no phone, no Arabic. | https://support.squarespace.com/hc/en-us/articles/219648707-Contact-Squarespace-Customer-Support | "We don't offer assistance by phone." |
| egpPricing | n | EGP is not among its 27 billing currencies; Egypt is served USD. | https://www.squarespace.com/pricing.txt | "Complete pricing for all Squarespace subscription plans across 27" |
| availableInEgypt | p | The site serves prices to Egypt, but its commerce country and currency article does not list Egypt or EGP; PayPal is the likely route. | https://support.squarespace.com/hc/en-us/articles/205811248-Supported-countries-and-currencies-for-Squarespace-Commerce | "Available in most countries around the world." |

**Unverified:** orderFee, gatewayFees, noCode, multiStore, cod, fakeOrders, transfer, wallets, installments, egyptCarriers, bosta, landingPages, aiAssistant

**Contradictions and cautions**
- Plans: the pricing page served to Egypt has three plans; llms.txt and pricing.txt list four. Plus is priced only for the US, UK, Canada, Australia, New Zealand and the euro area, which explains it.
- Core fee: 0% on the pricing page, 3% in llms.txt and pricing.txt (the text there fits the four-plan countries). Use the page served to Egypt, and US dollar prices in pricing.txt ($25 / $39...) are for the US.
- Squarespace Payments: 13 countries in the pricing FAQ, 15 on /payments (adds Australia and New Zealand). Egypt is on neither.
- POS: "U.S. and U.K." in one row, "only in the U.S." in another.
- Cash on delivery: no official page found that offers or rules it out. Do not publish a "no".
- Stripe in Egypt: Squarespace's own pages only give regions ("parts of Asia"...), so "Stripe is not available" needs Stripe's page as source.

**Does better:** (1) polished designer templates; (2) selling services, courses, memberships and bookings; (3) abandoned cart emails and unlimited products even on the cheapest plan.

**Honest reasons to look elsewhere:** no built-in right-to-left text; no Arabic interface; priced in dollars; 2% of sales on Basic; no Egyptian gateway; Egypt and EGP absent from its commerce country and currency lists.
