import { styles } from "./styles";

export const FAQ = `{% assign s = section.settings %}
<div class="wrap questions"><h2>{{ s.heading }}</h2><div>
  <details><summary>{{ s.q0 }}</summary><p>{{ s.a0 }}</p></details>
  <details><summary>{{ s.q1 }}</summary><p>{{ s.a1 }}</p></details>
  <details><summary>{{ s.q2 }}</summary><p>{{ s.a2 }}</p></details>
  <details><summary>{{ s.q3 }}</summary><p>{{ s.a3 }}</p></details>
  <details><summary>{{ s.q4 }}</summary><p>{{ s.a4 }}</p></details>
</div></div>

{% stylesheet %}
${styles}
.questions { display: grid; gap: 24px; }
details { border-block-end: 1px solid var(--sf-line); }
summary { padding-block: 14px; min-block-size: 48px; font-size: 18px; font-weight: 650; cursor: pointer; }
details p { padding-block-end: 16px; }
@media (min-width: 760px) { .questions { grid-template-columns: 2fr 3fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"أسئلة التحضير","en":"Mixing questions"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"أسئلة قبل أول كأس","en":"Before your first glass"}},
    {"id":"q0","type":"text","label":{"ar":"السؤال ١","en":"Question 1"},"default":{"ar":"كيف أحضّر المشروب؟","en":"How do I mix a glass?"}},
    {"id":"a0","type":"text","label":{"ar":"الإجابة ١","en":"Answer 1"},"default":{"ar":"اسكب الماء البارد في الكأس ثم أضف المسحوق وحرّك.","en":"Pour cold water into a glass, add the powder and stir."}},
    {"id":"q1","type":"text","label":{"ar":"السؤال ٢","en":"Question 2"},"default":{"ar":"هل أحتاج إلى خلاط؟","en":"Do I need a blender?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة ٢","en":"Answer 2"},"default":{"ar":"تكفي ملعقة، أو يمكنك رجّ المشروب في زجاجة خلط محكمة الإغلاق.","en":"A spoon works, or shake it in a tightly closed shaker."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال ٣","en":"Question 3"},"default":{"ar":"متى أضيف الثلج؟","en":"When do I add ice?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة ٣","en":"Answer 3"},"default":{"ar":"أضف الثلج بعد خلط الماء والمسحوق.","en":"Add ice after mixing the powder and water."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال ٤","en":"Question 4"},"default":{"ar":"كيف أخفّف النكهة؟","en":"Can I make it milder?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة ٤","en":"Answer 4"},"default":{"ar":"أضف قليلاً من الماء وحرّك، ثم تذوّق.","en":"Stir in a splash of water and taste again."}},
    {"id":"q4","type":"text","label":{"ar":"السؤال ٥","en":"Question 5"},"default":{"ar":"كيف أغلق العبوة؟","en":"How do I close the pouch?"}},
    {"id":"a4","type":"text","label":{"ar":"الإجابة ٥","en":"Answer 5"},"default":{"ar":"اضغط على السحّاب بطوله بعد أخذ الكمية المطلوبة.","en":"Press the zip shut along its full length after scooping."}}
  ]
}
{% endschema %}`;
