import { styles } from "./styles";

export const FAQ = `{% assign s = section.settings %}
<div class="faq"><div class="wrap">
  <header class="head"><h1>{{ s.heading }}</h1><a class="link" href="{{ s.link }}">{{ s.contact }}</a></header>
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
.questions { max-inline-size: 860px; }
details { border-block-end: 1px solid var(--sf-line); }
summary { cursor: pointer; list-style: none; display: flex; gap: 16px; align-items: center; justify-content: space-between; min-block-size: 56px; padding-block: 14px; font: 600 clamp(17px, 1.4vw, 22px)/1.5 var(--sf-font-heading); color: var(--sf-ink); }
summary::-webkit-details-marker { display: none; }
summary::after { content: "+"; flex: none; display: grid; place-items: center; inline-size: 32px; block-size: 32px; border-radius: var(--sf-radius); background: var(--sf-brand); color: var(--sf-brand-ink); }
details[open] summary::after { content: "−"; }
details p { padding-block-end: 22px; max-inline-size: 60ch; color: var(--sf-muted); }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأسئلة الشائعة","en":"Frequently asked questions"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}},
    {"id":"link","type":"url","label":{"ar":"رابط التواصل","en":"Contact link"},"default":"/contact"},
    {"id":"contact","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"q1","type":"text","label":{"ar":"السؤال 1","en":"Question 1"},"default":{"ar":"كيف أختار المقاس؟","en":"How do I choose a size?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة 1","en":"Answer 1"},"default":{"ar":"قِس الصدر والخصر، ثم اختر المقاس من صفحة المنتج. إذا كنت بين مقاسين، فاختر الأكبر.","en":"Measure your chest and waist, then choose the size on the product page. Between two sizes, choose the larger one."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال 2","en":"Question 2"},"default":{"ar":"ماذا يشمل طقم السكراب؟","en":"What comes in a scrub set?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة 2","en":"Answer 2"},"default":{"ar":"يتكوّن الطقم عادةً من بلوزة وبنطال. راجع وصف المنتج لمعرفة القطع التي يشملها.","en":"A set is usually a top and trousers. Check the product description to see what is included."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال 3","en":"Question 3"},"default":{"ar":"كيف أغسل الزي؟","en":"How should I wash a uniform?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة 3","en":"Answer 3"},"default":{"ar":"اتبع ملصق العناية داخل القطعة، فهو يذكر أعلى درجة حرارة مناسبة للغسل والكيّ.","en":"Follow the care label inside the item. It shows the highest safe temperature for washing and ironing."}},
    {"id":"q4","type":"text","label":{"ar":"السؤال 4","en":"Question 4"},"default":{"ar":"هل للمرايل مقاسات؟","en":"Do aprons come in sizes?"}},
    {"id":"a4","type":"text","label":{"ar":"الإجابة 4","en":"Answer 4"},"default":{"ar":"تأتي أغلب المرايل بمقاس واحد. راجع وصف المنتج لمعرفة طريقة الربط.","en":"Most aprons come in one size. Check the product description for how it ties."}}
  ]
}
{% endschema %}`;
