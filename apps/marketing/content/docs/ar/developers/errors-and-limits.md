---
title: أخطاء API وحدوده
description: معنى كل رمز خطأ في API طلبي وماذا تفعل، مع حدود الاستخدام والصفحات والإعادة الآمنة والتواريخ والمبالغ.
order: 3
group: ابدأ هنا
updated: 2026-12-31
sources:
  - apps/backend/src/rest/errors.ts
  - apps/backend/src/rest/http.ts
  - apps/backend/src/rest/request.ts
  - packages/lib/src/agents/calls.lib.ts
  - packages/lib/src/agents/calls.server.ts
  - packages/lib/src/store-api/errors.lib.ts
  - packages/lib/src/store-api/common.dto.ts
---

لكل أخطاء API طلبي شكل واحد، وتعمل قواعد الحدود والصفحات والتواريخ والمبالغ نفسها في كل العناوين.

## شكل الخطأ

```json
{
  "error": {
    "code": "validation_failed",
    "message": "price: must be a decimal string such as \"149.50\"",
    "details": {
      "issues": [{ "path": "price", "message": "must be a decimal string such as \"149.50\"" }]
    }
  }
}
```

اجعل الكود يقرأ الحالة (status) و`code`. أما `message` فهي بالإنجليزية للمطورين، وقد تتغير كلماتها. وتظهر `details` فقط عندما تكون هناك تفاصيل.

## كل رموز الأخطاء

| الحالة | الرمز | ماذا تفعل |
| --- | --- | --- |
| 400 | `invalid_json` | صحّح محتوى الطلب. يجب أن يكون كائن JSON واحدًا بترميز UTF-8 |
| 400 | `invalid_content_type` | أضف الترويسة `Content-Type: application/json` |
| 400 | `body_too_large` | أرسل أقل من 1 ميجابايت، مثلًا سطورًا أقل في الطلب |
| 400 | `invalid_idempotency_key` | استخدم من 1 إلى 200 حرف إنجليزي أو رقم أو علامة، دون مسافات |
| 401 | `unauthorized` | راجع ترويسة `Authorization`. ربما أُوقف المفتاح أو انتهى تاريخه |
| 403 | `plan_required` | باقة المتجر لا تشمل API. رقِّ إلى [Pro](/payments/plans) |
| 403 | `scope_missing` | أنشئ مفتاحًا فيه الصلاحية المكتوبة في `details.scope` |
| 403 | `store_read_only` | المتجر مؤرشف أو موقوف. يمكنك قراءته لا تغييره |
| 403 | `store_unavailable` | حُذف متجر هذا المفتاح. استخدم مفتاح متجر آخر |
| 404 | `not_found` | راجع العنوان والرقم. وعنصر المتجر الآخر لا يظهر أيضًا |
| 409 | `conflict` | تغيّر العنصر في أثناء ذلك، أو القيمة مستخدمة مثل كود كوبون. اقرأه مرة أخرى ثم أعد المحاولة |
| 409 | `not_allowed` | العنصر لا يقبل هذا الآن. في الطلبات اقرأ `allowedActions` |
| 409 | `insufficient_stock` | المخزون لا يكفي. في `details` ما ينقص |
| 409 | `sku_taken` | منتج آخر يستخدم هذا الـ SKU. استخدم غيره |
| 409 | `cannot_publish` | الحساب لا يستطيع النشر، أو أوقف طلبي المنتج، أو المنتج الرقمي بلا ملف. اقرأ `message` |
| 409 | `store_category_limit` | في المتجر 1,000 فئة بالفعل. استخدم واحدة منها |
| 409 | `limit_reached` | في المتجر 5 Webhooks بالفعل. احذف واحدًا أولًا |
| 409 | `not_available` | Webhooks غير متاحة الآن. حاول لاحقًا |
| 409 | `idempotency_key_reused` | استخدمت هذا الـ `Idempotency-Key` لطلب مختلف. أرسل مفتاحًا جديدًا |
| 409 | `idempotency_in_progress` | الطلب الأول ما زال يعمل أو لم يكتمل. تأكد هل تم التغيير |
| 422 | `validation_failed` | صحّح الخانات المذكورة في `details.issues` |
| 422 | `category_required` | أرسل `categoryId`. ابحث عنه في [فئات طلبي](/developers/products#search-tallabys-categories) |
| 422 | `invalid_category` | لا توجد فئة كهذه في طلبي، أو هي للنوع الآخر من المنتجات |
| 422 | `invalid_store_category` | لا توجد فئة كهذه في هذا المتجر. [اعرض الفئات](/developers/products#list-the-stores-categories) |
| 422 | `image_failed` | لم يستطع طلبي استخدام بعض الصور. في `details.failed` أيها ولماذا |
| 422 | `image_required` | أضف صورة قبل إظهار المنتج |
| 422 | `variants_invalid` | أعطِ كل التركيبات الخيارات نفسها بالترتيب نفسه، دون تكرار |
| 422 | `variant_required` | للمنتج تركيبات. حدد أيها بـ `variantId` |
| 422 | `stock_not_tracked` | مخزون المنتج غير محدود، فلا يوجد ما تغيّره |
| 422 | `stock_preorder` | المنتج طلب مسبق، فلا يُحسب مخزونه |
| 422 | `stock_bundle` | غيّر مخزون المنتجات التي داخل الحزمة |
| 422 | `invalid_url` | استخدم للـ Webhook عنوان `https` عامًا على المنفذ 443 |
| 429 | `rate_limited` | انتظر الثواني المكتوبة في `Retry-After` ثم أعد الإرسال |
| 500 | `internal_error` | الخطأ من عندنا. بعد أي تغيير تأكد هل تم قبل أن ترسله مرة أخرى |

إذا تكرر `500` فأرسل إلى دعم طلبي `requestId` الموجود في `details`.

أي خانة أو معامل لا يعرفه API يُرفض بـ `validation_failed`، فتنتبه إلى الخطأ الإملائي فورًا.

## حدود الاستخدام

لكل مفتاح حدوده:

| الحد | عدد الطلبات |
| --- | --- |
| في الدقيقة | 120 |
| في الدقيقة للتغييرات (`POST` و`PATCH` و`DELETE`) | 30 |
| في اليوم، من منتصف الليل بتوقيت UTC | 20,000 |

يخبرك كل رد أين أنت في هذه الدقيقة: `RateLimit-Limit` و`RateLimit-Remaining`، و`RateLimit-Reset` وهو الثواني حتى تبدأ من جديد. إذا تخطيت حدًا يصلك `429`، ويقول `Retry-After` كم ثانية تنتظر. والطلبات المرفوضة تُحسب أيضًا، فانتظر قبل أن تعيد المحاولة.

> [!TIP]
> لا تسأل عن الطلبات كل بضع ثوانٍ. [Webhooks](/developers/webhooks) توصلها إليك.

## الصفحات

تعطيك القائمة حتى `limit` عنصرًا: 50 إذا لم تحدد، و100 على الأكثر. يفتح `nextCursor` الصفحة التالية، ويكون `null` في الأخيرة.

```bash
curl "https://api.tallaby.com/v1/orders?status=new&limit=100" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

للصفحة التالية أرسل الطلب نفسه وأضف `cursor` بقيمة `nextCursor`. أبقِ الفلاتر نفسها، ولا تقرأ الـ cursor أو تكتبه بنفسك.

في قائمة المنتجات قد ينتقل منتج إلى صفحة أخرى إذا تغيّر وأنت تقرأ. إذا كنت تنسخ كل المنتجات فاعتمد على `id` حتى لا يُحفظ منتج مرتين، واقرأ القائمة مرة أخرى لاحقًا.

## أرسل التغيير بأمان

قد ينقطع الاتصال بعد أن ينفّذ طلبي التغيير وقبل أن يصلك الرد. أرسل `Idempotency-Key` مع كل `POST` و`PATCH` و`DELETE`، فلا تغيّر الإعادة شيئًا مرتين.

```bash
curl -X POST https://api.tallaby.com/v1/inventory \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: restock-2026-12-03-001" \
  -d '{"lines": [{"productId": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10", "adjust": 10}]}'
```

- اختر مفتاحًا جديدًا لكل تغيير، مثل UUID أو رقم مستند عندك.
- لم يصلك رد؟ أرسل الطلب نفسه تمامًا بالمفتاح نفسه. إذا كان قد تم، تصلك نتيجته مع الترويسة `Idempotent-Replayed: true`.
- نتذكر المفتاح 24 ساعة.
- بعد أي خطأ غير `500` يمكنك تصحيح الطلب واستخدام المفتاح نفسه.

## التواريخ

- الأوقات بصيغة ISO 8601 وبتوقيت UTC، مثل `2026-12-03T09:30:00.000Z`. والوقت الذي ترسله يحتاج إلى منطقة زمنية أيضًا: `Z` أو `+02:00`. وفي العنوان اكتب `+` هكذا: `%2B`.
- الأيام، مثل `from` و`to`، تُكتب `2026-12-03` وتُحسب بتوقيت القاهرة.

## المبالغ

- المبلغ نص بخانتين عشريتين، مثل `"349.00"`، فلا يضيع شيء في التقريب. أرسله نصًا أيضًا: `"price": "349.00"` وليس `349`.
- يقول `currency` ما العملة، مثل `EGP` أو `SAR`. لا تفترض أنها الجنيه المصري.
