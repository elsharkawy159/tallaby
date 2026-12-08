import { styles } from "./styles";

export const FAQ = `{% assign s = section.settings %}
<div class="faq"><div class="wrap columns">
  <div class="faq-title"><h1>{{ s.heading }}</h1><a class="link" href="{{ s.link }}">{{ s.contact }}</a></div>
  <div class="questions">
    <details open><summary>{{ s.q1 }}</summary><p>{{ s.a1 }}</p></details>
    <details><summary>{{ s.q2 }}</summary><p>{{ s.a2 }}</p></details>
    <details><summary>{{ s.q3 }}</summary><p>{{ s.a3 }}</p></details>
    <details><summary>{{ s.q4 }}</summary><p>{{ s.a4 }}</p></details>
  </div>
</div></div>

{% stylesheet %}
${styles}
.faq { background: var(--sf-paper); }
.columns { display: grid; gap: clamp(24px, 5vw, 72px); align-items: start; }
.faq-title { padding: clamp(22px, 3vw, 44px); background: var(--sf-shelf); border-radius: var(--sf-radius); }
.faq-title a { margin-block-start: 12px; }
.questions { border-block-start: 1px solid var(--sf-line); }
details { border-block-end: 1px solid var(--sf-line); }
summary { cursor: pointer; list-style: none; display: flex; gap: 14px; align-items: center; justify-content: space-between; min-block-size: 56px; padding-block: 12px; font: 500 clamp(16px, 1.4vw, 21px)/1.5 var(--sf-font-heading); }
summary::-webkit-details-marker { display: none; }
summary::after { content: "+"; flex: none; color: var(--sf-brand); }
details[open] summary::after { content: "−"; }
details p { padding-block-end: 20px; max-inline-size: 56ch; color: var(--sf-muted); }
@media (min-width: 760px) { .columns { grid-template-columns: 2fr 3fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأسئلة الشائعة","en":"Frequently asked questions"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}},
    {"id":"link","type":"url","label":{"ar":"رابط التواصل","en":"Contact link"},"default":"/contact"},
    {"id":"contact","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"q1","type":"text","label":{"ar":"السؤال 1","en":"Question 1"},"default":{"ar":"كيف أختار مقاس العباية؟","en":"How do I choose an abaya size?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة 1","en":"Answer 1"},"default":{"ar":"راجع الطول والمقاسات في وصف المنتج، ثم اختر المقاس من صفحة المنتج.","en":"Check the length and measurements in the product description, then choose your size on the product page."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال 2","en":"Question 2"},"default":{"ar":"ماذا يشمل الطقم؟","en":"What comes in a set?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة 2","en":"Answer 2"},"default":{"ar":"يتكوّن الطقم من قطعتين أو أكثر. راجع وصف المنتج لمعرفة القطع التي يشملها.","en":"A set has two or more pieces. Check the product description to see which pieces are included."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال 3","en":"Question 3"},"default":{"ar":"كيف أعتني بالقطع المطرزة؟","en":"How do I care for embroidered pieces?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة 3","en":"Answer 3"},"default":{"ar":"اتبع تعليمات ملصق العناية، ويُفضّل غسلها مقلوبة على درجة حرارة منخفضة.","en":"Follow the care label. Washing them inside out at a low temperature is best."}},
    {"id":"q4","type":"text","label":{"ar":"السؤال 4","en":"Question 4"},"default":{"ar":"هل يمكن كيّ القطيفة؟","en":"Can I iron velvet?"}},
    {"id":"a4","type":"text","label":{"ar":"الإجابة 4","en":"Answer 4"},"default":{"ar":"راجع رمز المكواة على الملصق، ويُفضّل الكيّ بالبخار من الجهة الداخلية.","en":"Check the iron symbol on the label. Steaming from the inside is best."}}
  ]
}
{% endschema %}`;
