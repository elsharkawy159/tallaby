---
title: اربط Claude أو ChatGPT
description: اجعل Claude أو ChatGPT أو Claude Code أو Cursor يضيف منتجاتك ويعدّلها. رابط الربط والخطوات وما تطلبه.
order: 2
group: مساعدو الذكاء الاصطناعي
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/ai-assistants/ai-assistants.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/ai-assistants/assistant-logos.lib.ts
  - apps/dashboard/messages/en.json
  - apps/backend/src/mcp/tools/products.ts
---

اربط مساعد الذكاء الاصطناعي الذي تستخدمه بطلبي، ثم اطلب منه أن يضيف منتجات أو يغيّر أسعارًا أو يعرف ما أوشك على النفاد. أنت تختار المتاجر التي يعمل عليها. يستخدم الربط MCP، وهو طريقة موحدة تستخدم بها مساعدات الذكاء الاصطناعي الخدمات الأخرى.

## رابط الربط

هو واحد لكل المتاجر:

```text
https://mcp.tallaby.com/mcp
```

## Claude

1. افتح Claude (claude.ai أو تطبيق الكمبيوتر أو الهاتف) وانتقل إلى **Settings › Connectors**.
2. اضغط **Add custom connector**.
3. سمِّه Tallaby، والصق الرابط، ثم اضغط **Add**.
4. اضغط **Connect**. ستُفتح صفحة طلبي: سجّل الدخول، واختر متاجرك وما يستطيع Claude فعله، ثم اضغط **موافق**.
5. افتح محادثة جديدة، وفعّل Tallaby من قائمة الأدوات (+)، ثم اطلب ما تحتاجه.

## ChatGPT

1. افتح chatgpt.com وانتقل إلى **Settings › Apps › Advanced settings**، ثم فعّل **Developer mode**.
2. عد إلى **Apps** واضغط **Create**.
3. سمِّه Tallaby، والصق الرابط، واختر **OAuth** في Authentication، وحدّد **I trust this application**، ثم اضغط **Create**.
4. ستُفتح صفحة طلبي: سجّل الدخول، واختر متاجرك وما يستطيع ChatGPT فعله، ثم اضغط **موافق**.
5. في المحادثة اضغط **+ › Developer mode**، واختر Tallaby، ثم اطلب ما تحتاجه.

## Claude Code

شغّل هذا في الطرفية:

```bash
claude mcp add --transport http tallaby https://mcp.tallaby.com/mcp
```

ثم افتح Claude Code، واكتب `/mcp`، واختر **tallaby**، واضغط **Authenticate**. سيفتح المتصفح صفحة طلبي.

## Cursor

افتح **Cursor Settings › MCP & Integrations › New MCP server**، أو أضف هذا إلى `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "tallaby": {
      "url": "https://mcp.tallaby.com/mcp"
    }
  }
}
```

اضغط **Connect** بجانب tallaby لتُفتح صفحة طلبي.

## ماذا تطلب منه

يعمل المساعد اليوم على **المنتجات والفئات**. أمثلة:

- «أضف هذه المنتجات الخمسة. روابط الصور بالأسفل. اكتب الوصف بالعربية والإنجليزية واتركها مسودات.»
- «ارفع أسعار فئة الأحذية 10%، لكن أرني القائمة أولًا.»
- «ما المنتجات التي بقي منها أقل من 5؟»

لا يستطيع رؤية الطلبات أو العملاء أو تصميم موقعك أو محفظتك أو تغييرها، حتى إذا سمحت بأكثر من ذلك في صفحة طلبي. راجع [قائمة الأدوات كاملة](/connect/ai-tools).

## معلومات تهمك

- **الصور يجب أن تكون روابط.** أعطه روابط `https` عامة لصور JPEG أو PNG أو WebP حتى 5 ميجابايت. الصورة المرفقة في المحادثة ليس لها رابط.
- **المنتج الجديد الذي له صورة يُنشر فورًا.** اطلب مسودات إذا أردت المراجعة أولًا.
- **اترك خيار السؤال قبل التنفيذ مفعّلًا في المساعد.** يطلب منه طلبي أن يريك التغييرات الكبيرة أولًا، وهذا الخيار يضمن ذلك.
- تعتمد خطوات Claude وChatGPT على باقتك عندهما، وقد يغيّران أماكن القوائم.

## إلغاء الربط

احذف Tallaby من قائمة الربط أو التطبيقات في المساعد. لا توجد في لوحة التحكم قائمة بالمساعدين المربوطين بعد. اقرأ [الصلاحيات والأمان](/connect/ai-access-and-security) لتعرف ما يحدث للصلاحية بعدها.
