import { styles } from "./styles";

export const FAQ_PAGE = `{% assign s = section.settings %}
<div class="faq"><div class="wrap columns">
  <div class="faq-title stitched"><h1>{{ s.heading }}</h1><a class="link" href="{{ s.link }}">{{ s.contact }}</a></div>
  <div class="questions">
    <details open><summary>{{ s.q1 }}</summary><p>{{ s.a1 }}</p></details>
    <details><summary>{{ s.q2 }}</summary><p>{{ s.a2 }}</p></details>
    <details><summary>{{ s.q3 }}</summary><p>{{ s.a3 }}</p></details>
    <details><summary>{{ s.q4 }}</summary><p>{{ s.a4 }}</p></details>
  </div>
</div></div>

{% stylesheet %}
${styles}
.columns { display: grid; gap: 32px; }
.questions details { border-block-end: 1px solid var(--sf-line); }
summary { min-block-size: 48px; padding-block: 12px; cursor: pointer; font-weight: 700; }
details p { padding-block-end: 16px; }
@media (min-width: 760px) { .columns { grid-template-columns: 2fr 3fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأسئلة الشائعة","en":"Frequently asked questions"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}},
    {"id":"link","type":"url","label":{"ar":"رابط التواصل","en":"Contact link"},"default":"/contact"},
    {"id":"contact","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"q1","type":"text","label":{"ar":"السؤال 1","en":"Question 1"},"default":{"ar":"كيف أجد المكونات؟","en":"Where can I find the ingredients?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة 1","en":"Answer 1"},"default":{"ar":"راجع قائمة المكونات في وصف المشروب وعلى العبوة.","en":"Check the ingredient list in the drink description and on the pouch."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال 2","en":"Question 2"},"default":{"ar":"كيف أختار النكهة؟","en":"How do I choose a flavour?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة 2","en":"Answer 2"},"default":{"ar":"تجد اسم النكهة في عنوان المنتج وتفاصيلها في وصفه.","en":"Look for the flavour in the product title and its notes in the description."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال 3","en":"Question 3"},"default":{"ar":"ما الفرق بين الكيس والأظرف؟","en":"How do the pouch and sticks differ?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة 3","en":"Answer 3"},"default":{"ar":"تأخذ من الكيس الكمية التي تحتاجها، أما الظرف فيحتوي على حصة منفصلة.","en":"Scoop what you need from the pouch. Each stick holds a single serving."}},
    {"id":"q4","type":"text","label":{"ar":"السؤال 4","en":"Question 4"},"default":{"ar":"أين أطرح سؤالاً عن منتج؟","en":"Where can I ask about a product?"}},
    {"id":"a4","type":"text","label":{"ar":"الإجابة 4","en":"Answer 4"},"default":{"ar":"استخدم نموذج التواصل واذكر اسم المنتج في رسالتك.","en":"Use the contact form and include the product name in your message."}}
  ]
}
{% endschema %}`;
