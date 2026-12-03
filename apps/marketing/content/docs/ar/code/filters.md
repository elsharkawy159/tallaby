---
title: الفلاتر
description: كل فلاتر Liquid المتاحة. الأسعار والصور والروابط وكلمات المتجر بالتفصيل، ثم الفلاتر العامة في جداول قصيرة.
order: 14
group: المرجع
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/liquid-filters.ts
  - packages/store-sections/src/code/liquid-vocabulary.ts
  - packages/store-sections/src/code/liquid.server.ts
---

في Liquid الخاص بطلبي يغيّر الفلتر القيمة قبل طباعتها. اكتبه بعد القيمة وبعد علامة `|`، واكتب خياراته بعد نقطتين: `{{ value | filter: option }}`.

الفلتر غير المعروف مشكلة عند الحفظ، فلا يصل خطأ كتابة إلى الزوار.

## الأسعار

الأسعار أرقام صحيحة بأصغر وحدة في العملة، فتُكتب 250 جنيهًا `25000`.

```liquid
{{ 25000 | money }}
{{ 125050 | money }}
{{ 25000 | money_with_currency }}
{{ 25000 | money_without_trailing_zeros }}
{{ 125050 | money_without_currency }}
{{ 25000 | money_with_symbol }}
```

| الفلتر | القيمة | صفحة عربية | صفحة إنجليزية |
| --- | --- | --- | --- |
| `money` | `25000` | 250 جنيه | 250 EGP |
| `money` | `125050` | 1,250.5 جنيه | 1,250.5 EGP |
| `money_with_currency` | `25000` | 250 EGP | 250 EGP |
| `money_without_trailing_zeros` | `25000` | 250 جنيه | 250 EGP |
| `money_without_currency` | `125050` | 1,250.5 | 1,250.5 |
| `money_with_symbol` | `25000` | 250 جنيه | 250 EGP |

- اسم العملة هو الاسم الذي يعرضه المتجر. وينتهي `money_with_currency` دائمًا بالرمز المكوّن من ثلاثة أحرف.
- لا تظهر الكسور في المبالغ الصحيحة، فنتيجة `money` و`money_without_trailing_zeros` واحدة.
- `money_with_symbol` يرسم رمز العملة إذا كان المتجر يستخدمه، مثل رمز الريال السعودي. وفي غير ذلك هو مثل `money`.
- استخدم `money_without_currency` للسعر المشطوب بجانب السعر الحالي.

## الصور والروابط

```liquid
{{ section.settings.photo | image_url }}
{{ section.settings.photo | image_tag: class: 'photo', alt: 'A cup', width: 600, height: 400 }}
{{ 'image' | placeholder_svg_tag: 'photo' }}
{{ 'Shop now' | link_to: '/products', 'All products' }}
```

| الفلتر | الخيارات | النتيجة |
| --- | --- | --- |
| `image_url` | يقبل `width` و`height` | عنوان الصورة كما هو |
| `image_tag` | `alt`، `class`، `width`، `height`، `loading` (`lazy`، أو `eager` لأول صورة في الصفحة) | وسم `img` كامل |
| `placeholder_svg_tag` | اسم كلاس | رسم رمادي قبل وجود صورة |
| `link_to` | العنوان ثم وصف (title) | النص كرابط. والعنوان غير الآمن يعطي النص وحده |

لا تطلب صورة أصغر بنفسك. في المتجر تحصل كل `img` ليس لها `srcset` على نسخ أصغر من صورتك للهاتف. أضف `sizes` لتحدد عرض الصورة على الشاشة:

```liquid
<img src="{{ section.settings.photo | image_url }}" alt="{{ section.settings.heading }}" sizes="(min-width: 900px) 50vw, 100vw" loading="lazy">
```

## الكلمات والأرقام

```liquid
{{ 'add_to_cart' | t }}
{{ 'Summer Sale 2026!' | handleize }}
{{ 4.666 | format_number: 1 }}
{{ 1250 | format_number }}
```

| الفلتر | القيمة | النتيجة |
| --- | --- | --- |
| `t` | `add_to_cart` | «أضف إلى السلة»، أو Add to cart في صفحة إنجليزية |
| `handleize` | Summer Sale 2026! | `summer-sale-2026`. وتبقى الحروف العربية |
| `format_number` | `4.666` مع الخيار `1` | `4.7` بأرقام الصفحة: ٤٫٧ في صفحة عربية |
| `format_number` | `1250` | `1,250`، أو ١٬٢٥٠ في صفحة عربية |

الكلمات التي يعرفها `t`. وأي نص آخر يعود كما هو:

| المفتاح | الإنجليزية | العربية |
| --- | --- | --- |
| `add_to_cart` | Add to cart | أضف إلى السلة |
| `sold_out` | Sold out | نفدت الكمية |
| `out_of_stock` | Out of Stock | غير متوفر |
| `sale` | Sale | خصم |
| `from` | From | يبدأ من |
| `price` | Price | السعر |
| `quantity` | Quantity | الكمية |
| `view_all` | View all | عرض الكل |
| `search` | Search | بحث |
| `menu`، `open_menu`، `close_menu` | Menu, Open menu, Close menu | القائمة، افتح القائمة، اقفل القائمة |
| `add_to_wishlist` | Add to wishlist | أضف للمفضلة |
| `trending`، `seasonal` | Trending, Seasonal | رائج، موسمي |
| `previous`، `next` | Previous, Next | السابق، التالي |
| `show_details`، `show_product` | Show details, Show product | اعرض التفاصيل، اعرض المنتج |
| `slides`، `slide`، `pause_slides` | Featured, Slide, Pause slideshow | عروض مميزة، الشريحة، إيقاف العرض |
| `compare_handle` | Move the handle to compare before and after | حرّك الفاصل للمقارنة بين قبل وبعد |

## الفلاتر العامة: النصوص

| الفلتر | النتيجة |
| --- | --- |
| `append`، `prepend` | يضيف نصًا بعد القيمة أو قبلها |
| `upcase`، `downcase`، `capitalize` | يغيّر حالة الحروف الإنجليزية |
| `strip`، `lstrip`، `rstrip` | يحذف المسافات من الطرفين أو البداية أو النهاية |
| `squish`، `normalize_whitespace` | يجعل المسافات المتكررة مسافة واحدة. و`squish` يحذف مسافات الطرفين أيضًا |
| `strip_html` | يحذف وسوم HTML |
| `strip_newlines`، `newline_to_br` | يحذف الأسطر الجديدة، أو يضيف `<br>` قبلها |
| `replace`، `replace_first`، `replace_last` | يستبدل كل المواضع أو الأول أو الأخير |
| `remove`، `remove_first`، `remove_last` | يحذف كل المواضع أو الأول أو الأخير |
| `truncate` | يقص النص إلى عدد من الحروف، والنقاط «...» محسوبة منها |
| `truncatewords` | يقص النص إلى عدد من الكلمات |
| `split` | يقسّم النص إلى قائمة |
| `slice` | جزء من نص أو قائمة: البداية ثم الطول |
| `slugify` | نص يصلح لعنوان، مثل `handleize` |
| `number_of_words` | يعد الكلمات |
| `default` | قيمة بديلة إذا كانت القيمة فارغة أو غير موجودة أو `false` |
| `raw` | يطبع HTML كما هو |
| `escape`، `escape_once`، `xml_escape` | يحمي HTML مرة واحدة. نحمي ما تطبعه من الأصل، فلا تحتاج إليها |

## الفلاتر العامة: الأرقام

| الفلتر | النتيجة |
| --- | --- |
| `plus`، `minus`، `times` | يجمع ويطرح ويضرب |
| `divided_by` | يقسم. نتيجة `5` على `2` هي `2.5`. ولنتيجة صحيحة فقط أضف `true` كخيار ثانٍ |
| `modulo` | باقي القسمة |
| `round`، `floor`، `ceil` | يقرّب إلى الأقرب أو الأقل أو الأعلى. و`round: 1` يبقي رقمًا عشريًا واحدًا |
| `abs` | دون علامة السالب |
| `at_least`، `at_most` | لا يقل عن رقم، أو لا يزيد عليه |
| `to_integer` | نص إلى رقم |

## الفلاتر العامة: القوائم

| الفلتر | النتيجة |
| --- | --- |
| `size` | عدد العناصر، أو عدد حروف النص |
| `first`، `last` | العنصر الأول أو الأخير |
| `join` | نص واحد بفاصل بين العناصر |
| `array_to_sentence_string` | نص واحد بالإنجليزية: "a, b, and c" |
| `map` | خانة واحدة من كل عنصر |
| `where`، `reject` | العناصر التي لخانتها قيمة معينة، أو البقية |
| `find`، `find_index` | أول عنصر منها، أو ترتيبه |
| `has` | `true` إذا وُجد عنصر منها |
| `group_by` | يجمّع حسب خانة. لكل مجموعة `name` و`items` |
| `sort`، `sort_natural` | يرتب، حسب خانة إذا ذكرتها. و`sort_natural` يتجاهل حالة الحروف |
| `reverse` | بالترتيب العكسي |
| `uniq` | دون تكرار |
| `compact` | دون العناصر الفارغة |
| `concat` | قائمتان في قائمة واحدة |
| `push`، `unshift` | مع عنصر مضاف في النهاية أو البداية |
| `pop`، `shift` | دون العنصر الأخير أو الأول |
| `sum` | المجموع، مجموع خانة إذا ذكرتها |
| `sample` | عنصر عشوائي. قد نحتفظ بالقسم دقيقة، فلا يتغير في كل زيارة |

`where_exp` و`reject_exp` و`group_by_exp` و`has_exp` و`find_exp` و`find_index_exp` غير متاحة. استخدم `for` مع `if`.

## الفلاتر العامة: التواريخ

| الفلتر | النتيجة ليوم 3 ديسمبر 2026 |
| --- | --- |
| `date` | الصيغة التي تكتبها: `date: '%d/%m/%Y'` يعطي 03/12/2026 |
| `date_to_string` | 03 Dec 2026 |
| `date_to_long_string` | 03 December 2026 |
| `date_to_xmlschema`، `date_to_rfc822` | صيغ الخلاصات والبريد الإلكتروني |

تأتي أسماء الشهور بالإنجليزية. مع المقالات استخدم `article.date`، فهو يتبع لغة الصفحة. وقد تتأخر `'now'` دقيقة، لأننا نحتفظ بالقسم المرسوم دقيقة.

## الفلاتر العامة: البيانات والعناوين

| الفلتر | النتيجة |
| --- | --- |
| `url_encode`، `cgi_escape` | نص لمتغيرات العنوان، والمسافة فيه `+` |
| `uri_escape` | نص للعنوان، والمسافة فيه `%20` |
| `url_decode` | يرجع إلى نص عادي |
| `json`، `jsonify`، `inspect` | القيمة بصيغة JSON، وتفيدك أثناء التجربة |
| `base64_encode`، `base64_decode` | إلى Base64 ومنه |
| `sha256`، `hmac_sha256` | بصمة للنص |
