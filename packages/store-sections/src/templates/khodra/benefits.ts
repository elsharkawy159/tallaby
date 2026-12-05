import { styles } from "./styles";

export const BENEFITS = `{% assign s = section.settings %}
<div class="wrap"><h2>{{ s.heading }}</h2><div class="cards">
  <article>{% if s.photo0 %}<img src="{{ s.photo0 | image_url }}" alt="" sizes="(min-width: 760px) 30vw, 92vw" loading="lazy">{% endif %}<div class="caption"><b>{{ s.number0 }}</b><div><h3>{{ s.title0 }}</h3><p>{{ s.line0 }}</p></div></div></article>
  <article>{% if s.photo1 %}<img src="{{ s.photo1 | image_url }}" alt="" sizes="(min-width: 760px) 30vw, 92vw" loading="lazy">{% endif %}<div class="caption"><b>{{ s.number1 }}</b><div><h3>{{ s.title1 }}</h3><p>{{ s.line1 }}</p></div></div></article>
  <article>{% if s.photo2 %}<img src="{{ s.photo2 | image_url }}" alt="" sizes="(min-width: 760px) 30vw, 92vw" loading="lazy">{% endif %}<div class="caption"><b>{{ s.number2 }}</b><div><h3>{{ s.title2 }}</h3><p>{{ s.line2 }}</p></div></div></article>
</div></div>

{% stylesheet %}
${styles}
.wrap > h2 { margin-block-end: 26px; }
.cards { display: grid; gap: 24px; }
.cards img { inline-size: 100%; aspect-ratio: 5 / 4; object-fit: cover; border-radius: 16px; }
.caption { display: flex; align-items: baseline; gap: 12px; padding-block: 18px; border-block-end: 1px solid var(--sf-line); }
.caption b { font-size: 16px; color: var(--sf-muted); }
.caption p { margin-block-start: 6px; }
@media (min-width: 760px) { .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"طرق التحضير","en":"Ways to mix"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"من الكيس إلى الكأس","en":"From pouch to glass"}},
    {"id":"photo0","type":"image_picker","label":{"ar":"صورة التحضير ١","en":"Preparation photo 01"}},
    {"id":"number0","type":"text","label":{"ar":"رقم البطاقة ١","en":"Card 1 number"},"default":{"ar":"١","en":"01"}},
    {"id":"title0","type":"text","label":{"ar":"عنوان البطاقة ١","en":"Card 1 title"},"default":{"ar":"مكيال في الكأس","en":"Scoop into a glass"}},
    {"id":"line0","type":"text","label":{"ar":"نص البطاقة ١","en":"Card 1 text"},"default":{"ar":"أضف المسحوق إلى الماء البارد وحرّك.","en":"Stir the powder into cold water."}},
    {"id":"photo1","type":"image_picker","label":{"ar":"صورة التحضير ٢","en":"Preparation photo 02"}},
    {"id":"number1","type":"text","label":{"ar":"رقم البطاقة ٢","en":"Card 2 number"},"default":{"ar":"٢","en":"02"}},
    {"id":"title1","type":"text","label":{"ar":"عنوان البطاقة ٢","en":"Card 2 title"},"default":{"ar":"ثلج على ذوقك","en":"Pour over ice"}},
    {"id":"line1","type":"text","label":{"ar":"نص البطاقة ٢","en":"Card 2 text"},"default":{"ar":"أضف مكعبات الثلج وغصن نعناع عند التقديم.","en":"Finish with ice cubes and a sprig of mint."}},
    {"id":"photo2","type":"image_picker","label":{"ar":"صورة التحضير ٣","en":"Preparation photo 03"}},
    {"id":"number2","type":"text","label":{"ar":"رقم البطاقة ٣","en":"Card 3 number"},"default":{"ar":"٣","en":"03"}},
    {"id":"title2","type":"text","label":{"ar":"عنوان البطاقة ٣","en":"Card 3 title"},"default":{"ar":"خذ العبوة معك","en":"Pack it for later"}},
    {"id":"line2","type":"text","label":{"ar":"نص البطاقة ٣","en":"Card 3 text"},"default":{"ar":"أغلق الكيس وضعه في حقيبتك مع زجاجة الخلط.","en":"Reseal the pouch and pack it with your shaker."}}
  ]
}
{% endschema %}`;
