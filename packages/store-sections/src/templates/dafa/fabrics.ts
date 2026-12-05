import { styles } from "./styles";

export const FABRICS = `{% assign s = section.settings %}
<div class="fabrics"><div class="wrap">
  <header class="intro"><h2>{{ s.heading }}</h2><p>{{ s.line }}</p></header>
  {% if s.photo %}<img class="bench" src="{{ s.photo | image_url }}" alt="{{ s.alt }}" loading="lazy" sizes="(min-width: 1440px) 1312px, (min-width: 760px) 92vw, 100vw">{% endif %}
  <div class="labels{% unless s.photo %} flat{% endunless %}">
    <div class="care stitched"><h3>{{ s.f1 }}</h3><p>{{ s.f1_use }}</p><p class="tip">{{ s.f1_care }}</p></div>
    <div class="care stitched"><h3>{{ s.f2 }}</h3><p>{{ s.f2_use }}</p><p class="tip">{{ s.f2_care }}</p></div>
    <div class="care stitched"><h3>{{ s.f3 }}</h3><p>{{ s.f3_use }}</p><p class="tip">{{ s.f3_care }}</p></div>
    <div class="care stitched"><h3>{{ s.f4 }}</h3><p>{{ s.f4_use }}</p><p class="tip">{{ s.f4_care }}</p></div>
  </div>
  <p class="note">{{ s.note }} <a class="link" href="{{ s.link }}">{{ s.button }}</a></p>
</div></div>

{% stylesheet %}
${styles}
.fabrics { background: var(--sf-brand); color: var(--sf-brand-ink); }
.intro { display: grid; gap: 12px; }
.intro p { max-inline-size: 46ch; font-size: clamp(17px, 1.3vw, 21px); }
.bench { inline-size: 100%; aspect-ratio: 1.5; object-fit: cover; margin-block-start: clamp(22px, 3vw, 44px); border-radius: var(--sf-radius); }
.labels { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin-block-start: -36px; padding-inline: 10px; }
.labels.flat { margin-block-start: 28px; padding-inline: 0; }
.care { box-sizing: border-box; min-inline-size: 0; padding: 22px 18px; background: var(--sf-paper); color: var(--sf-ink); border-radius: var(--sf-radius); }
.care::after { color: var(--sf-brand); }
.care p { margin-block-start: 8px; font-size: 15px; line-height: 1.6; }
.care .tip { color: var(--sf-muted); }
@media (min-width: 520px) { .labels { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.note { margin-block-start: 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; }
@media (min-width: 760px) {
  .intro { grid-template-columns: 1fr 1fr; align-items: end; gap: 32px; }
  .bench { aspect-ratio: 2.6; }
  .labels { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(12px, 1.6vw, 24px); margin-block-start: -80px; padding-inline: clamp(16px, 2.4vw, 40px); }
  .care { padding: clamp(24px, 2.2vw, 36px); }
  .care p { font-size: 16px; }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"دليل الأقمشة","en":"Fabric guide"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"دليل الأقمشة الشتوية","en":"A guide to winter fabrics"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"لكل قماش استخدام وطريقة عناية. اختر القطعة المناسبة واحفظها جيدًا.","en":"Each fabric has its use and its care. Pick the right piece and look after it."}},
    {"id":"photo","type":"image_picker","label":{"ar":"صورة الأقمشة","en":"Fabric photograph"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"ملابس تريكو مطوية وكرات صوف على مقعد خشبي","en":"Folded knitwear and balls of wool on a wooden bench"}},
    {"id":"f1","type":"text","label":{"ar":"القماش 1","en":"Fabric 1"},"default":{"ar":"الصوف","en":"Wool"}},
    {"id":"f1_use","type":"text","label":{"ar":"استخدام القماش 1","en":"Fabric 1 use"},"default":{"ar":"قماش كثيف للمعاطف في الأيام الباردة.","en":"A dense fabric for coats on cold days."}},
    {"id":"f1_care","type":"text","label":{"ar":"عناية القماش 1","en":"Fabric 1 care"},"default":{"ar":"نظّفه بالفرشاة وعلّقه على شمّاعة عريضة.","en":"Brush it and hang it on a wide hanger."}},
    {"id":"f2","type":"text","label":{"ar":"القماش 2","en":"Fabric 2"},"default":{"ar":"التريكو","en":"Knit"}},
    {"id":"f2_use","type":"text","label":{"ar":"استخدام القماش 2","en":"Fabric 2 use"},"default":{"ar":"طبقة دافئة تحت المعطف أو الجاكيت.","en":"A warm layer under a coat or jacket."}},
    {"id":"f2_care","type":"text","label":{"ar":"عناية القماش 2","en":"Fabric 2 care"},"default":{"ar":"اطوِه ولا تعلّقه حتى يحافظ على شكله.","en":"Fold it instead of hanging it so it keeps its shape."}},
    {"id":"f3","type":"text","label":{"ar":"القماش 3","en":"Fabric 3"},"default":{"ar":"المبطّن","en":"Quilted"}},
    {"id":"f3_use","type":"text","label":{"ar":"استخدام القماش 3","en":"Fabric 3 use"},"default":{"ar":"خفيف الوزن ودافئ للخروج في البرد.","en":"Light and warm for going out in the cold."}},
    {"id":"f3_care","type":"text","label":{"ar":"عناية القماش 3","en":"Fabric 3 care"},"default":{"ar":"اتبع ملصق العناية واتركه يجف تمامًا.","en":"Follow the care label and let it dry fully."}},
    {"id":"f4","type":"text","label":{"ar":"القماش 4","en":"Fabric 4"},"default":{"ar":"الشامواه والجلد الصناعي","en":"Faux suede and leather"}},
    {"id":"f4_use","type":"text","label":{"ar":"استخدام القماش 4","en":"Fabric 4 use"},"default":{"ar":"جواكت للأيام الباردة والجافة.","en":"Jackets for cool, dry days."}},
    {"id":"f4_care","type":"text","label":{"ar":"عناية القماش 4","en":"Fabric 4 care"},"default":{"ar":"امسحه بقطعة قماش جافة وأبعده عن الحرارة.","en":"Wipe it with a dry cloth and keep it away from heat."}},
    {"id":"note","type":"text","label":{"ar":"الملاحظة","en":"Note"},"default":{"ar":"راجع ملصق العناية داخل كل قطعة قبل الغسل.","en":"Check the care label inside each piece before washing."}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"أسئلة عن العناية","en":"Care questions"}},
    {"id":"link","type":"url","label":{"ar":"الرابط","en":"Link"},"default":"/faq"}
  ]
}
{% endschema %}`;
