import { paperStyles } from "./paper";

export const FAQ = `{% assign s = section.settings %}
<div class="sheet" dir="{{ shop.dir }}"><span class="rule"></span><h1>{{ s.title }}</h1><div class="questions">
  <details open><summary>{{ s.q1 }}</summary><p>{{ s.a1 }}</p></details>
  <details><summary>{{ s.q2 }}</summary><p>{{ s.a2 }}</p></details>
  <details><summary>{{ s.q3 }}</summary><p>{{ s.a3 }}</p></details>
  <details><summary>{{ s.q4 }}</summary><p>{{ s.a4 }}</p></details>
  <details><summary>{{ s.q5 }}</summary><p>{{ s.a5 }}</p></details>
</div></div>

{% stylesheet %}
${paperStyles}
.sheet { max-width: 960px; }
.questions { margin-block-start: 32px; }
details { border-block-start: 1px solid var(--sf-line); }
summary { list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 20px; cursor: pointer; min-height: 48px; padding-block: 16px; font: 500 clamp(23px, 3vw, 34px)/1.4 var(--sf-font-heading); color: var(--sf-brand); }
summary::-webkit-details-marker { display: none; }
summary::after { content: ""; flex: none; width: 10px; height: 10px; border-block-end: 2px solid currentColor; border-inline-end: 2px solid currentColor; transform: rotate(45deg); }
[dir="rtl"] summary::after { transform: rotate(-45deg); }
details[open] summary::after { transform: rotate(225deg); }
[dir="rtl"] details[open] summary::after { transform: rotate(135deg); }
details p { padding-block-end: 24px; max-width: 56ch; }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأسئلة الشائعة","en":"Flower FAQ"},
  "settings": [
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"أسئلة عن الزهور","en":"Flower questions"}},
    {"id":"q1","type":"text","label":{"ar":"السؤال 1","en":"Question 1"},"default":{"ar":"ما الفرق بين الباقة وتنسيق المزهرية؟","en":"How does a bouquet differ from a vase arrangement?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة 1","en":"Answer 1"},"default":{"ar":"تُجمع سيقان الباقة معًا، أما تنسيق المزهرية فتوزّع فيه الزهور داخل الإناء.","en":"A bouquet gathers the stems into a bunch. A vase arrangement positions the flowers in a vessel."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال 2","en":"Question 2"},"default":{"ar":"كيف أختار حجم المزهرية؟","en":"How do I choose a vase?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة 2","en":"Answer 2"},"default":{"ar":"اختر فتحة تتّسع للسيقان وتدعم الباقة من دون ضغطها.","en":"Choose an opening that supports the bouquet and gives the stems room."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال 3","en":"Question 3"},"default":{"ar":"هل تحتاج الباقة المجففة إلى الماء؟","en":"Do dried flowers need water?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة 3","en":"Answer 3"},"default":{"ar":"لا، ضعها في مزهرية جافة بعيدًا عن الرطوبة.","en":"No. Keep them in a dry vase, away from moisture."}},
    {"id":"q4","type":"text","label":{"ar":"السؤال 4","en":"Question 4"},"default":{"ar":"أين أضع الزهور المقطوفة؟","en":"Where should I put cut flowers?"}},
    {"id":"a4","type":"text","label":{"ar":"الإجابة 4","en":"Answer 4"},"default":{"ar":"في مكان معتدل الحرارة، بعيدًا عن الشمس المباشرة ومصادر الحرارة.","en":"Somewhere cool, away from direct sun and heat."}},
    {"id":"q5","type":"text","label":{"ar":"السؤال 5","en":"Question 5"},"default":{"ar":"كيف أقصّ سيقان الزهور؟","en":"How do I trim the stems?"}},
    {"id":"a5","type":"text","label":{"ar":"الإجابة 5","en":"Answer 5"},"default":{"ar":"قصّ الأطراف بزاوية مائلة بمقص حاد ونظيف، ثم ضعها في الماء مباشرة.","en":"Cut the ends at an angle with clean, sharp scissors, then put them straight into water."}}
  ]
}
{% endschema %}`;
