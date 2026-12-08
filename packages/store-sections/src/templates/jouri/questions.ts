import { styles } from "./styles";

/** Three short questions about sizes, fabrics and care, centred on the home page. */
export const QUESTIONS = `{% assign s = section.settings %}
<div class="ask"><div class="wrap">
  <h2>{{ s.heading }}</h2>
  <p class="lead">{{ s.line }}</p>
  <div class="list">
    <details><summary>{{ s.q1 }}</summary><p>{{ s.a1 }}</p></details>
    <details><summary>{{ s.q2 }}</summary><p>{{ s.a2 }}</p></details>
    <details><summary>{{ s.q3 }}</summary><p>{{ s.a3 }}</p></details>
  </div>
  <a class="link more" href="{{ s.link }}">{{ s.more }}</a>
</div></div>

{% stylesheet %}
${styles}
.ask { background: var(--sf-paper); }
.ask .wrap { max-inline-size: 860px; text-align: center; }
.ask h2 { color: var(--sf-ink); }
.lead { margin-block: 10px 26px; color: var(--sf-muted); }
.list { text-align: start; border-block-start: 1px solid var(--sf-line); }
details { border-block-end: 1px solid var(--sf-line); }
summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 16px; min-block-size: 56px; padding-block: 12px; font-weight: 500; }
summary::-webkit-details-marker { display: none; }
summary::after { content: "+"; flex: none; font-size: 20px; color: var(--sf-brand); transition: transform 0.2s; }
details[open] summary::after { transform: rotate(45deg); }
details p { padding-block-end: 18px; color: var(--sf-muted); }
.more { margin-block-start: 18px; }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"أسئلة سريعة","en":"Quick questions"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"إجابات قصيرة عن المقاسات والخامات والعناية بالقطع.","en":"Short answers about sizes, fabrics and caring for your pieces."}},
    {"id":"q1","type":"text","label":{"ar":"السؤال 1","en":"Question 1"},"default":{"ar":"كيف أختار المقاس المناسب؟","en":"How do I choose my size?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة 1","en":"Answer 1"},"default":{"ar":"اختر المقاس من صفحة المنتج، وراجع الوصف لمعرفة الطول والقصة.","en":"Choose your size on the product page, and check the description for the length and cut."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال 2","en":"Question 2"},"default":{"ar":"ما خامات القطع؟","en":"What are the pieces made of?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة 2","en":"Answer 2"},"default":{"ar":"تُذكر خامة كل قطعة في وصفها، مثل القطيفة والكتان والدنيم والساتان.","en":"Each piece lists its fabric in the description, such as velvet, linen, denim or satin."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال 3","en":"Question 3"},"default":{"ar":"كيف أعتني بالقطع المطرزة؟","en":"How do I care for embroidered pieces?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة 3","en":"Answer 3"},"default":{"ar":"اتبع تعليمات ملصق العناية، ويُفضّل غسلها مقلوبة على درجة حرارة منخفضة.","en":"Follow the care label. Washing them inside out at a low temperature is best."}},
    {"id":"link","type":"url","label":{"ar":"رابط الأسئلة","en":"FAQ link"},"default":"/faq"},
    {"id":"more","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"كل الأسئلة","en":"All questions"}}
  ]
}
{% endschema %}`;
