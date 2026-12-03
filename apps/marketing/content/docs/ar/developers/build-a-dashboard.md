---
title: ابنِ لوحة تحكم خاصة بك
description: احتفظ بنسخة من طلباتك على طلبي في الخادم الخاص بك، بقراءة أولى كاملة وWebhooks ومراجعة كل ليلة، بـ Node.js فقط.
order: 11
group: Webhooks وشروحات
updated: 2026-12-03
sources:
  - apps/backend/src/rest/routes/orders.ts
  - packages/lib/src/store-api/orders/orders.server.ts
  - packages/lib/src/webhooks/signature.lib.ts
  - packages/lib/src/webhooks/webhooks.lib.ts
---

لتعرض طلباتك على طلبي في لوحة تحكم خاصة بك، احتفظ بنسخة منها على الخادم واجعل صفحاتك تقرأ النسخة. هذا أسرع، ويبقيك داخل [الحدود](/developers/errors-and-limits#rate-limits)، ويعمل حتى إذا انقطع الاتصال.

ثلاثة أجزاء تبقي النسخة صحيحة:

1. **قراءة أولى** تحضر الطلبات الموجودة عندك.
2. **Webhooks** تحضر كل تغيير عندما يحدث.
3. **مراجعة كل ليلة** تحضر ما فات الـ Webhook.

## قبل أن تبدأ

- Node.js 20 أو أحدث. لا تحتاج إلى أي حزم.
- [مفتاح](/developers/keys) فيه `store.read`. أضف `customers.read` فقط إذا كانت لوحتك تعرض الأسماء وأرقام الهواتف.
- خادم له عنوان `https` عام. وفي أثناء البناء [استخدم نفقًا](/developers/webhooks#test-on-your-computer).

أنشئ مجلدًا واحفظ فيه كود [التحقق من التوقيع](/developers/webhooks#nodejs) باسم `signature.mjs`.

## 1. اقرأ الطلبات

احفظ هذا في ملف `orders.mjs`. يطلب كل طلب تغيّر منذ وقت معين، صفحة بعد صفحة، ويحفظها في ملف.

```js
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const API = "https://api.tallaby.com/v1";
const FILE = "orders.json";

const copy = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { syncedAt: null, orders: {} };
const writeCopy = () => writeFileSync(FILE, JSON.stringify(copy));

async function get(path) {
  const response = await fetch(API + path, {
    headers: { Authorization: `Bearer ${process.env.TALLABY_KEY}` },
  });
  if (response.status === 429) {
    const seconds = Number(response.headers.get("retry-after") ?? 60);
    await new Promise((done) => setTimeout(done, seconds * 1000));
    return get(path);
  }
  const answer = await response.json();
  if (!response.ok) throw new Error(`${answer.error.code}: ${answer.error.message}`);
  return answer;
}

function keep(order) {
  if (order.isTest) return;
  const saved = copy.orders[order.id];
  // An older version must not replace a newer one.
  if (saved && saved.updatedAt > order.updatedAt) return;
  // A webhook sends more fields than the list, such as the address: keep them.
  copy.orders[order.id] = { ...saved, ...order };
}

/** For webhooks: saves one order. */
export function saveOrder(order) {
  keep(order);
  writeCopy();
}

/** The first time: every order. Later: what changed since the last time. */
export async function syncOrders() {
  const startedAt = new Date();
  // A minute earlier than the last sync, so nothing falls between the two.
  const since = copy.syncedAt ? new Date(Date.parse(copy.syncedAt) - 60_000) : new Date(0);
  let cursor = null;
  do {
    const query = new URLSearchParams({ updatedSince: since.toISOString(), includeItems: "true", limit: "100" });
    if (cursor) query.set("cursor", cursor);
    const page = await get(`/orders?${query}`);
    page.data.forEach(keep);
    cursor = page.nextCursor;
  } while (cursor);
  copy.syncedAt = startedAt.toISOString();
  writeCopy();
}

export const allOrders = () => Object.values(copy.orders);
```

مع 100 طلب في الصفحة تحتاج 10,000 طلب إلى 100 مرة.

## 2. استقبل التغييرات

احفظ هذا في ملف `server.mjs`:

```js
import { createServer } from "node:http";
import { allOrders, saveOrder, syncOrders } from "./orders.mjs";
import { isFromTallaby } from "./signature.mjs";

const server = createServer(async (request, response) => {
  const answer = (status, text) => response.writeHead(status).end(text);

  if (request.method === "POST" && request.url === "/tallaby") {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks);

    const signature = request.headers["tallaby-signature"];
    if (!isFromTallaby(body, signature, process.env.TALLABY_WEBHOOK_SECRET)) return answer(401, "wrong signature");

    const event = JSON.parse(body.toString("utf8"));
    if (event.type.startsWith("order.")) saveOrder(event.data);
    return answer(200, "ok");
  }

  if (request.method === "GET" && request.url === "/health") return answer(200, `${allOrders().length} orders`);
  answer(404, "not found");
});

server.listen(3000);

// 3. The first read now, then a check every 24 hours.
const sync = () => syncOrders().catch((error) => console.error("Sync failed:", error.message));
await sync();
setInterval(sync, 24 * 60 * 60 * 1000);
```

ثم:

1. أضف Webhook بعنوانك وفي آخره `/tallaby`، مثل `https://example.com/tallaby`، للحدثين `order.created` و`order.updated`.
2. شغّل الخادم بمفتاحك وبمفتاح توقيع الـ Webhook:

```bash
export TALLABY_KEY="tby_pat_…"
export TALLABY_WEBHOOK_SECRET="tby_whsec_…"
node server.mjs
```

3. أرسل تجربة من الـ Webhook، ثم اطلب من متجرك. يظهر الطلب في `orders.json`.

حفظ الطلب نفسه مرتين لا يغيّر شيئًا، فالإرسال المكرر آمن هنا. أما إذا كنت ترسل بريدًا أو تطبع بوليصة مع كل حدث [فتجاوز ما عالجته](/developers/webhooks#duplicates-and-order).

## 3. راجع مرة كل ليلة

السطور الأخيرة في `server.mjs` تفعل ذلك. قد يفوت الـ Webhook تغيير، مثلًا إذا توقف الخادم طويلًا. تعطيك `updatedSince` كل طلب تغيّر منذ آخر مراجعة، فتعود النسخة صحيحة.

إذا أعدت تشغيل الخادم يراجع فورًا ويكمل من `syncedAt`.

ولتحتفظ بنسخة من منتجاتك أيضًا افعل الشيء نفسه مع [`updatedSince` في المنتجات](/developers/products#list-products) وأحداث `product`.

## 4. اعرض أرقامك

في `allOrders()` ما تحتاجه صفحاتك. مثلًا الطلبات التي تنتظر تأكيدك:

```js
const waiting = allOrders().filter((order) => order.status === "new");
```

للمبيعات وأفضل المنتجات والمخزون المنخفض لا تحسبها بنفسك. اطلب [أرقام المتجر](/developers/store#get-the-stores-numbers) كل بضع دقائق، فتطابق تقاريرك في لوحة التحكم.

## قبل أن يستخدمها غيرك

- ضع تسجيل دخول على كل صفحة. نسختك بيانات خاصة بمتجرك.
- انتقل من الملف إلى قاعدة بيانات، مثل SQLite أو Postgres، عندما تصل إلى آلاف الطلبات. واستخدم `id` الطلب كمفتاح.
- ليؤكد الناس الطلبات ويشحنوها من صفحتك، يرسل الخادم [إجراءات الطلبات](/developers/orders#move-an-order-on) بمفتاح فيه `orders.write`. اعرض فقط الأزرار الموجودة في `allowedActions`.
