---
title: أساسيات Liquid
description: وسوم Liquid التي يمكنك استخدامها في القسم، وكيف نحمي ما تطبعه، والحلقات والمتغيرات والمسافات.
order: 12
group: المرجع
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/liquid-vocabulary.ts
  - packages/store-sections/src/code/liquid.server.ts
---

Liquid لغة تضع بيانات متجرك في طلبي داخل HTML. لها علامتان: `{{ … }}` تطبع قيمة، و`{% … %}` تنفّذ شيئًا مثل شرط أو حلقة.

## اطبع قيمة

```liquid
<h2>{{ section.settings.heading }}</h2>
<p>{{ product.price | money }}</p>
```

الجزء بعد الخط الرأسي [فلتر](/code/filters) يغيّر القيمة قبل طباعتها، ويمكنك استخدام أكثر من فلتر بالتتابع. والخانة غير الموجودة لا تطبع شيئًا.

## نحمي ما تطبعه

كل قيمة تطبعها تصبح آمنة: يظهر `<b>` كحروف وليس كخط عريض. لذلك لا تحتاج إلى فلتر `escape`. والكود الذي يستخدمه يعمل كما هو، فالنص يُحمى مرة واحدة. اجعل `escape` آخر فلتر، لأن النص الذي يغيّره فلتر بعده يُحمى مرة أخرى.

```liquid
{{ section.settings.heading }}            {% comment %} <b> prints as text {% endcomment %}
{{ section.settings.body }}               {% comment %} richtext prints as HTML {% endcomment %}
{{ '<strong>New</strong>' | raw }}        {% comment %} raw prints HTML, cleaned afterwards {% endcomment %}
```

نوعان من القيم يُطبعان كـ HTML: إعدادات النص المنسّق، والفلاتر التي تبني HTML مثل `image_tag`. استخدم `raw` فقط مع HTML كتبته بنفسك، وحتى عندها يفحص [المنظّف](/code/security-and-limits) النتيجة.

## الوسوم

| الوسم | ماذا يفعل |
| --- | --- |
| `if`، `elsif`، `else`، `endif` | يعرض جزءًا إذا تحقق شرط |
| `unless`، `endunless` | يعرض جزءًا إذا لم يتحقق شرط |
| `case`، `when`، `endcase` | يختار بين عدة قيم |
| `for`، `endfor` | يكرر جزءًا لكل عنصر في قائمة |
| `break`، `continue` | ينهي الحلقة، أو ينتقل إلى العنصر التالي |
| `cycle` | يطبع القيمة التالية من قيمه في كل مرة |
| `assign` | ينشئ متغيرًا |
| `capture`، `endcapture` | يضع جزءًا من الناتج في متغير |
| `increment`، `decrement` | يطبع رقمًا يزيد من 0، أو ينقص من -1 |
| `liquid` | عدة وسوم معًا، كل وسم في سطر |
| `echo` | يطبع قيمة داخل `liquid` |
| `comment`، `endcomment` | نص لا يراه أحد |
| `#` | تعليق في سطر واحد |
| `raw`، `endraw` | يطبع Liquid كما كُتب |
| `store_element` | يضيف نموذجًا أو فيديو أو غيرهما من [عناصر المتجر](/code/store-elements) |

## الشروط

```liquid
{% if product.on_sale and product.available %}
  <span>{{ 'sale' | t }}</span>
{% elsif product.available %}
  <span>{{ product.price | money }}</span>
{% else %}
  <span>{{ 'sold_out' | t }}</span>
{% endif %}

{% unless section.settings.hide_note %}<p>{{ section.settings.note }}</p>{% endunless %}

{% case section.settings.size %}
  {% when 'small' %}<p class="small">…</p>
  {% when 'medium', 'large' %}<p class="big">…</p>
  {% else %}<p>…</p>
{% endcase %}
```

- قارن بـ `==` و`!=` و`>` و`<` و`>=` و`<=` و`contains`. واربط بـ `and` و`or`. ولا توجد أقواس.
- `false` والقيمة غير الموجودة فقط تعدّان خطأ. النص الفارغ و`0` يعدّان صحيحين، فاستخدم `!= blank` لتفحص نصًا.
- مع القائمة افحص حجمها: `section.blocks.size > 0`.

## الحلقات

```liquid
{% for product in section.settings.items limit: 4 offset: 1 %}
  {% if product.featured_image == nil %}{% continue %}{% endif %}
  {% if forloop.index > 3 %}{% break %}{% endif %}
  <a href="{{ product.url }}">{{ forloop.index }}. {{ product.title }}</a>
{% else %}
  <p>{{ section.settings.empty_text }}</p>
{% endfor %}

{% for star in (1..5) %}★{% endfor %}
{% for line in section.blocks reversed %}<p class="{% cycle 'odd', 'even' %}">{{ line.settings.text }}</p>{% endfor %}
```

- `limit` و`offset` و`reversed` تحدد العناصر وترتيبها.
- `else` داخل `for` يظهر إذا كانت القائمة فارغة.
- `(1..5)` يعد من 1 إلى 5.

داخل الحلقة يعرف `forloop` أين أنت:

| الخانة | القيمة |
| --- | --- |
| `forloop.index`، `forloop.index0` | ترتيب العنصر، من 1 أو من 0 |
| `forloop.rindex`، `forloop.rindex0` | كم بقي، حتى 1 أو حتى 0 |
| `forloop.first`، `forloop.last` | `true` في أول عنصر أو آخر عنصر |
| `forloop.length` | عدد العناصر |

## المتغيرات

```liquid
{% assign sale_items = section.settings.items | where: 'on_sale', true %}
{% capture label %}{{ sale_items.size }} / {{ section.settings.items.size }}{% endcapture %}
<p>{{ label }}</p>

{% increment row %} {% increment row %}
{% decrement left %}

{% liquid
  assign saving = product.compare_at_price | minus: product.price
  if saving > 0
    echo saving | money
  endif
%}
```

## التعليقات والنص كما هو

```liquid
{% comment %} Nobody sees this text {% endcomment %}
{%# A short comment on one line %}
{% raw %}{{ this prints as written }}{% endraw %}
```

## المسافات

تترك الوسوم أسطرًا فارغة في HTML. تتجاهلها المتصفحات، فيمكنك تجاهلها غالبًا. وإذا كانت مؤثرة، مثل ما بين عناصر متجاورة في سطر، فأضف شرطة داخل العلامة لتحذف المسافة من تلك الجهة.

```liquid
<ul>
  {%- for block in section.blocks -%}
    <li>{{- block.settings.line -}}</li>
  {%- endfor -%}
</ul>
```

## لغتان

تأتي الإعدادات بلغة الزائر. وللكلمة التي ليست إعدادًا استخدم [فلتر `t`](/code/filters)، أو افحص اللغة:

```liquid
{% if request.locale == 'ar' %}العربية{% else %}English{% endif %}
```

## وسوم غير متاحة

تعطي هذه الوسوم مشكلة عند الحفظ: `include` و`render` و`layout` و`block` و`tablerow` و`javascript` و`form` و`paginate` و`section` و`sections` و`content_for` و`style`. القسم ملف واحد، فلا يستطيع تحميل مقاطع أو أقسام أخرى. للنموذج استخدم عنصر المتجر `form`، وللتنسيق استخدم جزء stylesheet.
