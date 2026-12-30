---
title: Webhooks
description: استقبل الطلبات الجديدة وتغييرات المنتجات من متجرك على طلبي فورًا على الخادم الخاص بك، وتأكد أنها من طلبي فعلًا.
order: 10
group: Webhooks وشروحات
updated: 2026-12-31
sources:
  - apps/backend/src/rest/routes/webhooks.ts
  - packages/lib/src/webhooks/webhooks.lib.ts
  - packages/lib/src/webhooks/signature.lib.ts
  - packages/lib/src/webhooks/send.server.ts
  - packages/lib/src/webhooks/worker.server.ts
  - packages/lib/src/webhooks/payload.server.ts
  - packages/db/migrations/0198_store_webhooks_and_api_keys.sql
---

الـ Webhook عنوان على الخادم الخاص بك. عندما يتغير طلب أو منتج في متجرك على طلبي، يرسله طلبي إليه بصيغة JSON، خلال ثوانٍ عادةً، فلا تحتاج إلى السؤال كل حين.

أضف واحدًا من **إعدادات المتجر › المطورون › مفاتيح API و Webhooks**، أو [بالـ API](#add-a-webhook). يعرض طلبي مفتاح التوقيع (secret) مرة واحدة. احفظه على الخادم.

تحتاج Webhooks إلى [باقة Pro](/payments/plans). عند انتهائها لا يُرسل شيء حتى تجدد. وما أنشأته قبل هذه القاعدة يستمر في العمل.

## الأحداث

| الحدث | متى |
| --- | --- |
| `order.created` | طلب جديد. وإذا كان الدفع بالبطاقة فبعد الدفع |
| `order.updated` | تغيّرت حالته أو دفعه أو عربونه أو توصيله، أو عُدّلت مبالغه أو كوبونه أو ملاحظاته أو عنوانه |
| `product.created` | أُضيف منتج |
| `product.updated` | تغيّرت بياناته أو سعره أو مخزونه أو صوره أو تركيباته، أو عاد من سلة المحذوفات |
| `product.deleted` | انتقل إلى سلة المحذوفات أو حُذف |

تعديل العنوان يرسل الحدث للطلبات التي لم تنتهِ بعد. وتغيير عدة أشياء مرة واحدة يرسل حدثًا واحدًا. وإذا تغيّر الطلب أو المنتج مرة أخرى قبل إرسال حدثه يصلك حدث واحد بأحدث البيانات.

الطلب يخصم من المخزون، فيرسل البيع `order.created`، ويرسل أيضًا `product.updated` للمنتج الذي يُحسب مخزونه.

## ما يصلك

طلب `POST` بهذا المحتوى، وهو هنا مختصر:

```json
{
  "id": "1d7a2c54-0c8e-4f2b-8b1e-2f6d9a3c5e10",
  "type": "order.created",
  "createdAt": "2026-12-03T09:30:00.000Z",
  "storeId": "3e1d7a52-6f0b-4a8e-9b1c-5d2f8e7a4c90",
  "data": {
    "id": "b7c2a9d4-51e8-4f6a-8d0b-2c9e7f3a1d55",
    "number": "TLB-10042",
    "status": "new",
    "total": "409.00",
    "currency": "EGP",
    "isTest": false,
    "updatedAt": "2026-12-03T09:30:00.000Z"
  }
}
```

| الخانة | المعنى |
| --- | --- |
| `id` | رقم الإرسال. لا يتغير عند إعادة المحاولة |
| `type` | الحدث |
| `createdAt` | متى حدث |
| `storeId` | المتجر |
| `data` | الطلب كله كما في [اقرأ طلبًا](/developers/orders#get-an-order)، أو المنتج كله كما في [اقرأ منتجًا](/developers/products#get-a-product) |

- في `data` حال العنصر عندما يرسله طلبي، وليس عندما وقع الحدث.
- مع `product.deleted` يكون في `data` كل من `id` و`sku` فقط.
- بيانات العميل مخفية، إلا إذا فعّلت `includeCustomer` لهذا الـ Webhook.
- تصلك طلبات التجربة أيضًا، وفيها `isTest` تساوي `true`.

| الترويسة | القيمة |
| --- | --- |
| `Tallaby-Event` | الحدث، مثل `order.created` |
| `Tallaby-Delivery` | القيمة نفسها التي في `id` |
| `Tallaby-Signature` | `t=<time>,v1=<signature>` |

## تحقق من التوقيع

يستطيع أي شخص أن يرسل طلبًا إلى عنوانك. يثبت التوقيع أنه من طلبي وأن أحدًا لم يغيّره.

`t` هو الوقت بالثواني. و`v1` هو HMAC-SHA256 لقيمة `t` ثم نقطة ثم المحتوى، مصنوع بمفتاح التوقيع ومكتوب بصيغة hex. استخدم المحتوى كما وصل تمامًا، قبل أن تقرأه كـ JSON.

### Node.js

احفظ هذا في ملف `signature.mjs`:

```js
import { createHmac, timingSafeEqual } from "node:crypto";

/** body: the raw body, as a string or a Buffer. header: Tallaby-Signature. */
export function isFromTallaby(body, header, secret) {
  const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!match) return false;

  const [, time, signature] = match;
  const age = Math.abs(Date.now() / 1000 - Number(time));
  if (age > 300) return false; // older than 5 minutes

  const expected = createHmac("sha256", secret).update(`${time}.`).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
```

في Express استخدم `express.raw({ type: "application/json" })` لهذا العنوان ومرّر `req.body`. أما `express.json()` المعتادة فتغيّر المحتوى، فيفشل التحقق.

### PHP

```php
<?php
function is_from_tallaby(string $body, string $header, string $secret): bool
{
    if (!preg_match('/^t=(\d+),v1=([0-9a-f]{64})$/', $header, $match)) {
        return false;
    }
    if (abs(time() - (int) $match[1]) > 300) {
        return false; // older than 5 minutes
    }
    $expected = hash_hmac('sha256', $match[1] . '.' . $body, $secret);
    return hash_equals($expected, $match[2]);
}

$body = file_get_contents('php://input');
$header = $_SERVER['HTTP_TALLABY_SIGNATURE'] ?? '';

if (!is_from_tallaby($body, $header, getenv('TALLABY_WEBHOOK_SECRET'))) {
    http_response_code(401);
    exit;
}

$event = json_decode($body, true);
// Save $event, then answer.
http_response_code(200);
```

إذا فشل التحقق دائمًا فراجع ثلاثة أشياء: أن مفتاح التوقيع خاص بهذا الـ Webhook، وأن المحتوى كما وصل، وأن ساعة الخادم مضبوطة.

## رد بسرعة

رد بأي حالة `2xx` خلال 10 ثوانٍ. احفظ الحدث، ثم رد، ثم نفّذ الأعمال البطيئة مثل رسائل البريد أو الاتصال بخدمات أخرى. لا يتبع طلبي التحويل إلى عنوان آخر (redirect)، وأي رد آخر يُحسب فشلًا.

## إعادة المحاولة

الإرسال الذي يفشل يُعاد، والانتظار يطول كل مرة:

| الإعادة | الانتظار قبلها |
| --- | --- |
| 1 | دقيقة واحدة |
| 2 | 5 دقائق |
| 3 | 30 دقيقة |
| 4 | ساعتان |
| 5 | 12 ساعة |
| 6 | 24 ساعة |

بعدها يكون الإرسال قد فشل نهائيًا. ويمكنك خلال 30 يومًا أن تفتح **آخر الرسائل** للـ Webhook في لوحة التحكم وتضغط **إعادة الإرسال**.

إذا فشل كل إرسال لمدة 3 أيام يوقف طلبي الـ Webhook ويترك ما كان ينتظر. أصلح الخادم ثم فعّله من لوحة التحكم. ما فاتك لا يُرسل، فاقرأ [الطلبات التي تغيّرت](/developers/build-a-dashboard#3-check-once-a-night).

## أحداث كثيرة مرة واحدة

تُرسل الطلبات قبل المنتجات، ولكل متجر دوره. يمكن أن ينتظر للـ Webhook الواحد 2,000 حدث للطلبات و2,000 للمنتجات. بعدها لا تُضاف أحداث جديدة من النوع نفسه حتى يُرسل بعضها. إذا كان الخادم بطيئًا أو متوقفًا لفترة طويلة فاستكمل ما فاتك بـ `updatedSince` في [الطلبات](/developers/orders#list-orders) و[المنتجات](/developers/products#list-products).

## التكرار والترتيب

- قد يصلك الإرسال نفسه مرتين، مثلًا إذا ضاع ردك. احتفظ بقيمة `id` لما عالجته، ورد بـ `200` دون أن تعيد العمل.
- قد تصل الأحداث بغير ترتيبها. قارن `data.updatedAt` بما حفظته، وتجاهل الأقدم.

## جرّب على جهازك

يرسل طلبي إلى عناوين `https` عامة على المنفذ 443 فقط، فلا يعمل `localhost`.

1. افتح نفقًا (tunnel) إلى جهازك بأداة مثل Cloudflare Tunnel أو ngrok. تعطيك عنوان `https`.
2. أضف Webhook بهذا العنوان، واحفظ مفتاح التوقيع.
3. اضغط **إرسال تجربة** في لوحة التحكم، أو [أرسلها بالـ API](#send-a-test). في الرد الحالة والنص اللذان رد بهما الخادم.
4. غيّر حالة طلب في متجر تستخدمه للتجربة، وشاهده يصل.

احذف الـ Webhook عندما تنتهي، لأن العنوان قد يصبح لشخص آخر لاحقًا.

## اعرض Webhooks

`GET /v1/webhooks` · الصلاحية: `settings.write`

دون معاملات. يمكن أن يكون للمتجر 5 Webhooks.

```bash
curl https://api.tallaby.com/v1/webhooks \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77",
      "url": "https://example.com/tallaby",
      "events": ["order.created", "order.updated"],
      "includeCustomer": false,
      "enabled": true,
      "disabledReason": null,
      "disabledAt": null,
      "failingSince": null,
      "lastAttemptAt": "2026-12-03T09:31:00.000Z",
      "lastSuccessAt": "2026-12-03T09:31:00.000Z",
      "lastStatus": 200,
      "lastError": null,
      "createdAt": "2026-12-03T09:30:00.000Z"
    }
  ]
}
```

| الخانة | المعنى |
| --- | --- |
| `enabled`، `disabledReason` | هل يعمل، ومن أوقفه: `seller` أي التاجر، أو `failures` بعد 3 أيام من الفشل وحده، أو `key_stopped` عندما أُوقف المفتاح الذي أضافه |
| `failingSince` | أول فشل منذ آخر نجاح |
| `lastStatus` | حالة HTTP لآخر رد |
| `lastError` | لماذا فشل آخر إرسال: `http_error` (رد ليس `2xx`) أو `timeout` أو `redirect` أو `certificate` أو `connection_failed` أو `not_found` (العنوان غير موجود)، أو مشكلة في العنوان |

## أضف Webhook

`POST /v1/webhooks` · الصلاحية: `settings.write`

| الخانة | النوع | مطلوب | المعنى |
| --- | --- | --- | --- |
| `url` | نص | نعم | عنوان `https` عام على المنفذ 443، ليس فيه اسم مستخدم أو كلمة مرور |
| `events` | قائمة | نعم | حدث أو أكثر من [الأحداث](#events) |
| `includeCustomer` | true أو false | لا | `true`: أرسل الأسماء وأرقام الهواتف والعناوين مع الطلبات. ويحتاج المفتاح إلى `customers.read` أيضًا |

```bash
curl -X POST https://api.tallaby.com/v1/webhooks \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/tallaby",
    "events": ["order.created", "order.updated"]
  }'
```

يصلك `201` والـ Webhook، وهو هنا مختصر:

```json
{
  "data": {
    "id": "9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77",
    "url": "https://example.com/tallaby",
    "enabled": true,
    "secret": "tby_whsec_…"
  }
}
```

`secret` في هذا الرد فقط. إذا ضاع منك فاحذف الـ Webhook وأضفه من جديد. ولتغيّر العنوان أو الأحداث افعل الشيء نفسه.

## أرسل تجربة

`POST /v1/webhooks/{id}/test` · الصلاحية: `settings.write`

يرسل حدث `webhook.test` الآن وينتظر رد الخادم. لا يُعاد إرساله إذا فشل، ويعمل حتى مع Webhook متوقف. يمكنك إرسال 5 تجارب في الدقيقة. ولا يحتاج إلى محتوى.

```bash
curl -X POST https://api.tallaby.com/v1/webhooks/9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77/test \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": {
    "id": "1d7a2c54-0c8e-4f2b-8b1e-2f6d9a3c5e10",
    "type": "webhook.test",
    "status": "delivered",
    "responseStatus": 200,
    "responseBody": "ok",
    "error": null,
    "durationMs": 184
  }
}
```

`status` هي `delivered` (وصل) أو `failed` (فشل). و`responseBody` أول 1 كيلوبايت من رد الخادم، وتقول `error` ما الخطأ بكلمات `lastError` نفسها.

## احذف Webhook

`DELETE /v1/webhooks/{id}` · الصلاحية: `settings.write`

لا يُرسل إليه شيء بعدها، ولا حتى الأحداث التي كانت تنتظر.

```bash
curl -X DELETE https://api.tallaby.com/v1/webhooks/9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": { "id": "9c2b8d1e-7f60-4b3a-9d52-8a1e6c0f4b77" }
}
```
