---
title: التتبع والبكسل
description: اربط ميتا وتيك توك وسناب شات وGoogle Analytics وGoogle Tag Manager بمتجرك، واعرف الأحداث التي تصل إلى كل منها.
order: 7
group: بياناتك
updated: 2026-12-29
keywords: [بيكسل, بكسل, فيسبوك بيكسل, pixel, facebook pixel, meta pixel, google analytics]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/marketing/tracking/page.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/marketing/tracking/pixels.client.tsx
  - packages/lib/src/integrations/registry.ts
  - packages/lib/src/integrations/validate.ts
  - packages/lib/src/integrations/meta-tracking.lib.ts
  - apps/ecommerce/lib/storefront-events.client.ts
  - apps/ecommerce/lib/tracking-consent.lib.ts
  - apps/dashboard/messages/en.json
---

للتتبع في طلبي تلصق رقمًا واحدًا، فيرسل متجرك الزيارات والمبيعات إلى المنصة. لا تضيف أي كود. وكل أداة تخص متجرًا واحدًا.

## الربط

1. افتح **التسويق › التتبع والبيكسل**.
2. لفيسبوك أو تيك توك أو سناب شات الصق المعرّف تحت المنصة واضغط **إضافة**. يمكنك إضافة حتى 10 بيكسلات لكل منصة.
3. لتحليلات جوجل أو Google Tag Manager أو Meta Conversions API افتحها من قائمة **أدوات تتبع أخرى** في الصفحة نفسها والصق المعرّف.

يبدأ التتبع بعد نشر متجرك.

| الأداة | ما تلصقه | أين تجده |
| --- | --- | --- |
| Meta Pixel | Pixel ID، من 15 أو 16 رقمًا | Meta Events Manager › Data sources |
| TikTok Pixel | Pixel ID، من 20 حرفًا ورقمًا بالإنجليزية | TikTok Ads Manager › Tools › Events |
| Snapchat Pixel | Pixel ID، من 36 خانة بينها شرطات | Snapchat Ads Manager › Events Manager |
| Google Analytics 4 | Measurement ID، يبدأ بـ `G-` | Google Analytics › Admin › Data streams |
| Google Tag Manager | Container ID، يبدأ بـ `GTM-` | أعلى صفحة الحاوية |

قد تستغرق الأحداث الجديدة حتى 20 دقيقة لتظهر في المنصة.

## الأحداث التي تُرسل

| في المتجر | ميتا | تيك توك | سناب شات | Google Analytics وTag Manager |
| --- | --- | --- | --- | --- |
| فتح صفحة منتج | `ViewContent` | `ViewContent` | `VIEW_CONTENT` | `view_item` |
| إضافة منتج إلى السلة | `AddToCart` | `AddToCart` | `ADD_CART` | `add_to_cart` |
| فتح صفحة إتمام الطلب | `InitiateCheckout` | `InitiateCheckout` | `START_CHECKOUT` | `begin_checkout` |
| تسجيل طلب | `Purchase` | `Purchase` | `PURCHASE` | `purchase` |

وتُرسل زيارات الصفحات أيضًا. وفي الأحداث أرقام المنتجات والقيمة والعملة.

## المزيد مع ميتا

- **اختر الأحداث.** اضغط **اختيار الأحداث وتأكيد النطاق** تحت بيكسل فيسبوك، ثم شغّل كل حدث أو أوقفه. ويبدأ `Lead` متوقفًا، وهو لمن كتب عنوانه ولم يطلب.
- **Meta Conversions API** يرسل الشراء من خوادمنا أيضًا، فيصل حتى إذا حجب المتصفح البكسل. وتحسبهما ميتا مرة واحدة. إذا أضفت أكثر من بيكسل فيصل إلى **الأساسي** فقط.
- **إرسال الشراء عند التوصيل.** مع ربط Conversions API لا تُحسب الطلبات المرفوضة والملغاة مبيعات.
- **توثيق النطاق.** الصق العلامة التي تعطيك إياها ميتا. يحتاج ذلك إلى نطاق خاص بك، وليس عنوان `mytallaby.com`.

## Google Tag Manager

استخدمه إذا احتجت إلى وسم ليس في هذه الصفحة. يضع المتجر أحداث Google المذكورة أعلاه في طبقة البيانات (data layer)، ومعها كائن `ecommerce` فيه `items` و`value` و`currency`، و`transaction_id` مع الشراء.

> [!WARNING]
> يشغّل Tag Manager كل ما تضيفه إلى الحاوية. أنت مسؤول عن هذه الوسوم وعن أي موافقة يحتاجها زوار متجرك.

اختر طريقة واحدة مع Google Analytics. إذا ربطته هنا ووضعت وسمه في الحاوية أيضًا حُسب كل حدث مرتين.

## الخصوصية

يبدأ التتبع عندما يفتح الزائر المتجر. ويستطيع الزائر إيقافه من **إعدادات ملفات تعريف الارتباط** أسفل الصفحة. إذا كانت دولتك تطلب أكثر من ذلك فاسأل من يعرف قوانينها.

## تأكد أنه يعمل

1. افتح متجرك في نافذة متصفح عادية ليس فيها مانع إعلانات.
2. افتح منتجًا، وأضفه إلى السلة، وانتقل إلى إتمام الطلب.
3. ابحث عن الأحداث في العرض المباشر أو عرض الاختبار في المنصة. وفي ميتا هو Events Manager › Test events.
