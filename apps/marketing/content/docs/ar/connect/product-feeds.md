---
title: كتالوج المنتجات
description: رابط واحد بكل منتجاتك لكتالوجات ميتا وGoogle Merchant Center وتيك توك، وخطوات كل منصة، وما في الملف.
order: 5
group: بياناتك
updated: 2026-12-29
sources:
  - apps/ecommerce/app/api/feeds/[file]/route.ts
  - apps/ecommerce/lib/product-feed/product-feed.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/product-feeds.lib.ts
  - apps/dashboard/messages/en.json
---

لكل متجر منشور في طلبي كتالوج منتجات، وهو رابط فيه منتجاته وأسعارها وصورها ومخزونها. أعطه لميتا أو جوجل أو تيك توك، فتقرؤه في مواعيد ثابتة وتحدّث الكتالوج.

## أين تجد الرابط

افتح **التسويق › التتبع والبيكسل**، واختر **كتالوج الإعلانات (Product feed)** وانسخ **رابط الكتالوج**. شكله هكذا، وضع عنوان متجرك مكان `YOUR-STORE`:

```text
https://YOUR-STORE/api/feeds/products.xml
```

| الرابط | ما تحصل عليه |
| --- | --- |
| `/api/feeds/products.xml` | ملف XML بلغة المتجر الأولى. تقرؤه المنصات الثلاث |
| `/api/feeds/products.csv` | المنتجات نفسها بصيغة CSV |
| أضف `?lang=en` أو `?lang=ar` | النصوص بهذه اللغة إذا كانت في المتجر |

## ميتا (فيسبوك وإنستجرام)

1. افتح **Meta Commerce Manager** واختر الكتالوج الخاص بك أو أنشئ واحدًا.
2. اذهب إلى **Catalog › Data sources**، ثم **Add items › Data feed**.
3. اختر **Scheduled feed** والصق الرابط.
4. اختر التحديث يوميًا واحفظ.

## Google Merchant Center

1. افتح **Google Merchant Center** وأضف عنوان متجرك كموقعك الإلكتروني.
2. اذهب إلى **Products › Add products**، ثم **Add products from a file**.
3. اختر **Add a file link** والصق الرابط.
4. اختر الجلب يوميًا واحفظ.

## تيك توك

1. افتح **TikTok Ads Manager**، ثم **Assets › Catalogs**.
2. أنشئ كتالوجًا أو افتح الكتالوج الخاص بك واختر **Add products**.
3. اختر **Data feed** والصق الرابط.
4. اختر التحديث يوميًا واحفظ.

## ما في الملف

| الخانة | القيمة |
| --- | --- |
| `id`، `item_group_id` | رقم المنتج. وللمنتج الذي له خيارات سطر لكل خيار، ويجمعها رقم المنتج |
| `title`، `description`، `link` | بلغة الملف، أو باللغة الأخرى إذا لم توجد |
| `image_link`، `additional_image_link` | الصورة الأولى وحتى 10 صور أخرى |
| `availability` | `in stock` أو `out of stock` |
| `price`، `sale_price` | مثل `1250.00 EGP` بعملة المتجر |
| `brand` | علامة المنتج التجارية، أو اسم المتجر |
| `product_type`، `google_product_category` | فئة المتجر والفئات التي فوقها، مثل `رجالي > أحذية > بوت`، وفئة جوجل إذا عُرفت |
| `color`، `size` | من الخيارات |

## معلومات تهمك

- يحتاج المنتج إلى اسم وسعر وصورة ليظهر في الملف. ولا تظهر المسودات ولا ما في سلة المحذوفات.
- يتسع الملف لـ 5,000 سطر، والمنتجات الأحدث أولًا.
- قد يحتاج التغيير إلى 15 دقيقة ليصل إلى الرابط، ثم تقرؤه المنصة في موعدها.
- إذا لم يكن المتجر منشورًا أو كان متوقفًا يرد الرابط «Not found».
- عناوين المتاجر تنتهي الآن بـ `.mytallaby.com`. الرابط القديم على `.tallaby.com` ما زال يعمل، لكن الأفضل أن تضع الرابط الجديد من **رابط الكتالوج**.
