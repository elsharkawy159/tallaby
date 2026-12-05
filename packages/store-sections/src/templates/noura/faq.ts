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
.faq-title { padding: clamp(22px, 3vw, 44px); background: var(--sf-sun); border-radius: var(--sf-radius); }
.faq-title a { margin-block-start: 12px; }
.questions { display: grid; gap: 10px; }
details { background: color-mix(in srgb, var(--sf-shelf) 35%, var(--sf-paper)); border-radius: var(--sf-radius); padding-inline: clamp(16px, 2vw, 30px); }
summary { cursor: pointer; list-style: none; display: flex; gap: 14px; align-items: center; justify-content: space-between; min-block-size: 54px; padding-block: 12px; font: 600 clamp(17px, 1.5vw, 23px)/1.5 var(--sf-font-heading); }
summary::-webkit-details-marker { display: none; }
summary::after { content: "+"; flex: none; }
details[open] summary::after { content: "−"; }
details p { padding-block-end: 20px; max-inline-size: 54ch; }
@media (min-width: 760px) { .columns { grid-template-columns: 2fr 3fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأسئلة الشائعة","en":"Frequently asked questions"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}},
    {"id":"link","type":"url","label":{"ar":"رابط التواصل","en":"Contact link"},"default":"/contact"},
    {"id":"contact","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"q1","type":"text","label":{"ar":"السؤال 1","en":"Question 1"},"default":{"ar":"ماذا يشمل الطقم؟","en":"What comes in a matching set?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة 1","en":"Answer 1"},"default":{"ar":"يتكوّن الطقم من قطع متناسقة. راجع وصف المنتج لمعرفة القطع التي يشملها.","en":"A set contains coordinating pieces. Check the product description to see which pieces are included."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال 2","en":"Question 2"},"default":{"ar":"كيف أختار لون القطعة؟","en":"How do I choose a colour?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة 2","en":"Answer 2"},"default":{"ar":"إذا توفّرت القطعة بأكثر من لون، اختر اللون من صفحة المنتج.","en":"If an item comes in more than one colour, choose it on the product page."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال 3","en":"Question 3"},"default":{"ar":"كيف أعرف طريقة غسل القطعة؟","en":"How should I wash an item?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة 3","en":"Answer 3"},"default":{"ar":"اتبع تعليمات ملصق العناية الموجود داخل القطعة.","en":"Follow the care label inside the item."}},
    {"id":"q4","type":"text","label":{"ar":"السؤال 4","en":"Question 4"},"default":{"ar":"هل يمكن كيّ القماش؟","en":"Can I iron the fabric?"}},
    {"id":"a4","type":"text","label":{"ar":"الإجابة 4","en":"Answer 4"},"default":{"ar":"راجع رمز المكواة على الملصق. تشير النقاط إلى درجة الحرارة، والعلامة المتقاطعة تعني عدم الكيّ.","en":"Check the iron symbol on the label. The dots show the heat, and a crossed-out iron means do not iron."}}
  ]
}
{% endschema %}`;
