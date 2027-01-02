---
title: ابدأ استخدام API طلبي
description: اقرأ متجرك على طلبي وعدّله من الكود الخاص بك. أرسل أول طلب في دقيقتين، واعرف ما يفعله API وما لا يفعله.
order: 1
group: ابدأ هنا
updated: 2026-12-31
keywords: [api, rest api]
sources:
  - apps/backend/src/rest/registry.ts
  - apps/backend/src/rest/http.ts
  - apps/backend/src/rest/openapi.ts
  - docs/superpowers/specs/2026-12-03-public-api-design.md
---

يتيح API طلبي للكود الخاص بك أن يعمل مع متجر واحد على طلبي: يقرأ منتجاته ومخزونه وطلباته وكوبوناته ويغيّرها، ويقرأ عملاءه. ومع Webhooks يخبر طلبي الخادم الخاص بك عندما يتغير شيء. يحتاج إلى [باقة Pro](/payments/plans). أما [مساعدو الذكاء الاصطناعي](/connect/ai-assistants) فربطهم متاح في كل الباقات.

## أرسل أول طلب

1. في لوحة التحكم افتح **إعدادات المتجر › المطورون › مفاتيح API و Webhooks** واضغط **مفتاح جديد**. انسخ المفتاح، لأنه يظهر مرة واحدة.
2. ضع المفتاح في الطرفية (terminal):

```bash
export TALLABY_KEY="tby_pat_…"
```

3. اطلب بيانات متجرك:

```bash
curl https://api.tallaby.com/v1/store \
  -H "Authorization: Bearer $TALLABY_KEY"
```

يصلك متجرك بصيغة JSON، وهو هنا مختصر:

```json
{
  "data": {
    "name": "Example store",
    "url": "https://example.mytallaby.com",
    "currency": "EGP",
    "status": "active",
    "website": "published"
  }
}
```

ثم اطلب آخر خمسة طلبات في متجرك:

```bash
curl "https://api.tallaby.com/v1/orders?limit=5" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

## الأساسيات

| ماذا | القيمة |
| --- | --- |
| العنوان | `https://api.tallaby.com/v1` |
| المفتاح | الترويسة `Authorization: Bearer tby_pat_…` |
| المتجر | كل مفتاح يعمل مع متجر واحد، فلا ترسل رقم المتجر أبدًا |
| محتوى الطلب | JSON مع الترويسة `Content-Type: application/json` |
| عنصر واحد | `{ "data": { … } }` |
| قائمة | `{ "data": [ … ], "nextCursor": "…" }` |
| خطأ | `{ "error": { "code": "…", "message": "…" } }` |

استخدم API من خادم، وليس من صفحة ويب أو تطبيق هاتف. هناك يستطيع أي شخص أن يقرأ المفتاح.

## ما يمكنك فعله

| تريد أن | الصفحة |
| --- | --- |
| تقرأ المتجر وأرقامه | [المتجر](/developers/store) |
| تضيف المنتجات وتغيّرها وتحذفها | [المنتجات](/developers/products) |
| تقرأ المخزون وتغيّره | [المخزون](/developers/inventory) |
| تقرأ الطلبات وتؤكدها وتشحنها | [الطلبات](/developers/orders) |
| تقرأ العملاء | [العملاء](/developers/customers) |
| تنشئ الكوبونات وتغيّرها | [الكوبونات](/developers/coupons) |
| يصلك خبر كل تغيير | [Webhooks](/developers/webhooks) |

## ما لا يفعله API

هذه الأشياء تبقى في لوحة التحكم:

- **الأموال:** المحفظة والشحن والسحب وحسابات الدفع.
- **الطلبات المدفوعة:** إلغاء طلب وصلت أمواله أو ردّ مبلغه.
- **حسابك:** النطاقات، ومفاتيح التطبيقات المربوطة، وحذف المتجر.
- **الطلبات والموقع:** إضافة طلب، أو تغيير تصميم الموقع.

## للأدوات والذكاء الاصطناعي

وصف API كله في ملف OpenAPI 3.1 واحد: [api.tallaby.com/v1/openapi.json](https://api.tallaby.com/v1/openapi.json). لا يحتاج إلى مفتاح. استورده في Postman، أو أنشئ منه مكتبة، أو أعطه لمساعد ذكاء اصطناعي واطلب منه الكود الذي تحتاجه.

لتدير المتجر بالمحادثة دون كود استخدم [مساعدي الذكاء الاصطناعي](/connect/ai-assistants).

## الإصدار الأول لا يتغير

نضيف إلى `v1` ولا نحذف منه. لا نغيّر اسم خانة ولا نزيلها، لكن قد تظهر في الردود خانات جديدة، فاجعل الكود يتجاهل ما لا يعرفه.

## الخطوة التالية

- [المفاتيح والصلاحيات](/developers/keys)
- [الأخطاء والحدود](/developers/errors-and-limits)
- [ابنِ لوحة تحكم خاصة بك](/developers/build-a-dashboard)
