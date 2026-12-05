import { styles } from "./styles";

export const FAQ = `{% assign s = section.settings %}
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
.faq { background: var(--sf-paper); color: var(--sf-ink); }
.columns { display: grid; gap: clamp(24px, 5vw, 72px); align-items: start; }
.faq-title { display: grid; justify-items: start; gap: 12px; padding: clamp(28px, 3vw, 48px); background: var(--sf-brand); color: var(--sf-brand-ink); border-radius: var(--sf-radius); }
.questions { display: grid; }
details { border-block-end: 1px solid var(--sf-line); }
details:first-child { border-block-start: 1px solid var(--sf-line); }
summary { cursor: pointer; list-style: none; display: flex; gap: 14px; align-items: center; justify-content: space-between; min-block-size: 56px; padding-block: 14px; font: 600 clamp(18px, 1.5vw, 24px)/1.45 var(--sf-font-heading); }
summary::-webkit-details-marker { display: none; }
summary::after { content: "+"; flex: none; font-size: 1.3em; color: var(--sf-brand); }
details[open] summary::after { content: "−"; }
details p { padding-block-end: 22px; max-inline-size: 58ch; }
@media (min-width: 760px) { .columns { grid-template-columns: 2fr 3fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأسئلة الشائعة","en":"Frequently asked questions"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}},
    {"id":"link","type":"url","label":{"ar":"رابط التواصل","en":"Contact link"},"default":"/contact"},
    {"id":"contact","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"q1","type":"text","label":{"ar":"السؤال 1","en":"Question 1"},"default":{"ar":"كيف أختار مقاس المعطف؟","en":"How do I choose a coat size?"}},
    {"id":"a1","type":"text","label":{"ar":"الإجابة 1","en":"Answer 1"},"default":{"ar":"قارن القياسات في وصف المنتج بمعطف لديك، واترك مساحة لبلوفر تحته.","en":"Compare the measurements in the product description with a coat you own, and leave room for a sweater underneath."}},
    {"id":"q2","type":"text","label":{"ar":"السؤال 2","en":"Question 2"},"default":{"ar":"ما الفرق بين الصوف والتريكو؟","en":"What is the difference between wool and knit?"}},
    {"id":"a2","type":"text","label":{"ar":"الإجابة 2","en":"Answer 2"},"default":{"ar":"الصوف قماش منسوج كثيف يُستخدم في المعاطف، والتريكو قماش محبوك يُستخدم في البلوفرات والأوشحة.","en":"Wool cloth is a dense woven fabric used for coats. Knit is looped yarn, used for sweaters and scarves."}},
    {"id":"q3","type":"text","label":{"ar":"السؤال 3","en":"Question 3"},"default":{"ar":"كيف أحفظ الملابس الشتوية بعد الموسم؟","en":"How do I store winter clothes after the season?"}},
    {"id":"a3","type":"text","label":{"ar":"الإجابة 3","en":"Answer 3"},"default":{"ar":"نظّفها حسب ملصق العناية واتركها تجف تمامًا، ثم احفظها في مكان جاف. اطوِ التريكو وعلّق المعاطف على شمّاعات عريضة.","en":"Clean them as the care label says and let them dry fully, then store them somewhere dry. Fold knitwear and hang coats on wide hangers."}},
    {"id":"q4","type":"text","label":{"ar":"السؤال 4","en":"Question 4"},"default":{"ar":"هل يمكن غسل الجاكيت المبطّن في الغسالة؟","en":"Can I machine-wash a quilted jacket?"}},
    {"id":"a4","type":"text","label":{"ar":"الإجابة 4","en":"Answer 4"},"default":{"ar":"راجع ملصق العناية داخل الجاكيت. بعض الجواكت المبطّنة تُغسل في الغسالة بدورة هادئة، وبعضها يحتاج إلى تنظيف جاف.","en":"Check the care label inside the jacket. Some quilted jackets can go in the machine on a gentle cycle, and some need dry cleaning."}}
  ]
}
{% endschema %}`;
