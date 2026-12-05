import { styles } from "./styles";

/** The trade's own section: how to measure, what the fabrics mean and how to wash, under the folded-uniforms photo. */
export const FIT = `{% assign s = section.settings %}
<div class="fit"><div class="wrap">
  <div class="table{% if s.photo %} photo{% endif %}">
    {% if s.photo %}<img src="{{ s.photo | image_url }}" alt="{{ s.alt }}" loading="lazy" sizes="(min-width: 1440px) 1312px, 92vw">{% endif %}
    <header class="over"><h2>{{ s.heading }}</h2><p>{{ s.line }}</p></header>
  </div>
  <div class="sheet">
    <div class="card"><h3>{{ s.measure }}</h3><dl>
      <div><dt>{{ s.chest }}</dt><dd>{{ s.chest_how }}</dd></div>
      <div><dt>{{ s.waist }}</dt><dd>{{ s.waist_how }}</dd></div>
      <div><dt>{{ s.length }}</dt><dd>{{ s.length_how }}</dd></div>
    </dl></div>
    <div class="card"><h3>{{ s.fabric }}</h3><dl>
      <div><dt>{{ s.blend }}</dt><dd>{{ s.blend_how }}</dd></div>
      <div><dt>{{ s.stretch }}</dt><dd>{{ s.stretch_how }}</dd></div>
    </dl></div>
    <div class="card"><h3>{{ s.wash }}</h3><dl>
      <div><dt>{{ s.heat }}</dt><dd>{{ s.heat_how }}</dd></div>
      <div><dt>{{ s.colour }}</dt><dd>{{ s.colour_how }}</dd></div>
    </dl></div>
  </div>
</div></div>

{% stylesheet %}
${styles}
.fit { background: var(--sf-paper); }
.table img { inline-size: 100%; aspect-ratio: 2; object-fit: cover; border-radius: var(--sf-radius); background: var(--sf-shelf); }
.over { display: grid; gap: 8px; padding-block: 20px 16px; border-block-end: 1px solid var(--sf-line); }
.over p { max-inline-size: 52ch; color: var(--sf-muted); }
.sheet { display: grid; gap: clamp(12px, 1.4vw, 20px); margin-block-start: clamp(20px, 2.4vw, 36px); }
.card { padding: clamp(18px, 2vw, 32px); background: var(--sf-shelf); border-block-start: 4px solid var(--sf-brand); border-radius: var(--sf-radius); }
dl { display: grid; gap: 14px; margin-block-start: 14px; }
dl div { display: grid; gap: 2px; padding-block-start: 14px; border-block-start: 1px solid var(--sf-line); }
dt { font-weight: 700; color: var(--sf-ink); }
dd { color: var(--sf-muted); }
@media (min-width: 760px) { .table img { aspect-ratio: 2.6; } }
@media (min-width: 960px) {
  .sheet { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .photo { display: grid; }
  .photo img, .photo .over { grid-area: 1 / 1; }
  .photo .over { align-self: start; justify-self: center; justify-items: center; text-align: center; margin-block-start: clamp(40px, 5vw, 88px); padding: 0; border: 0; max-inline-size: 52%; }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"دليل المقاس والخامة","en":"Size and fabric guide"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"صورة الأزياء المطوية","en":"Folded uniforms photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"أزياء مطوية في صفوف على طاولة بيضاء طويلة","en":"Folded uniforms in rows on a long white table"}},
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"اختيار المقاس والخامة","en":"Choosing size and fabric"}},
    {"id":"line","type":"text","label":{"ar":"المقدمة","en":"Introduction"},"default":{"ar":"قِس فوق ملابس خفيفة. إذا كنت بين مقاسين، فاختر المقاس الأكبر.","en":"Measure over light clothes. Between two sizes, choose the larger one."}},
    {"id":"measure","type":"text","label":{"ar":"عنوان القياس","en":"Measuring heading"},"default":{"ar":"كيف تقيس","en":"How to measure"}},
    {"id":"chest","type":"text","label":{"ar":"القياس 1","en":"Measurement 1"},"default":{"ar":"الصدر","en":"Chest"}},
    {"id":"chest_how","type":"text","label":{"ar":"طريقة القياس 1","en":"How to take measurement 1"},"default":{"ar":"لُفّ شريط القياس حول أعرض جزء من الصدر.","en":"Wrap the tape around the fullest part of the chest."}},
    {"id":"waist","type":"text","label":{"ar":"القياس 2","en":"Measurement 2"},"default":{"ar":"الخصر","en":"Waist"}},
    {"id":"waist_how","type":"text","label":{"ar":"طريقة القياس 2","en":"How to take measurement 2"},"default":{"ar":"قِس حول الخصر عند أضيق نقطة.","en":"Measure around the narrowest point of the waist."}},
    {"id":"length","type":"text","label":{"ar":"القياس 3","en":"Measurement 3"},"default":{"ar":"الطول","en":"Length"}},
    {"id":"length_how","type":"text","label":{"ar":"طريقة القياس 3","en":"How to take measurement 3"},"default":{"ar":"قِس من أعلى الكتف حتى نهاية القطعة.","en":"Measure from the top of the shoulder to the hem."}},
    {"id":"fabric","type":"text","label":{"ar":"عنوان الخامات","en":"Fabric heading"},"default":{"ar":"الخامات","en":"Fabrics"}},
    {"id":"blend","type":"text","label":{"ar":"الخامة 1","en":"Fabric 1"},"default":{"ar":"بوليستر وقطن","en":"Poly-cotton"}},
    {"id":"blend_how","type":"text","label":{"ar":"وصف الخامة 1","en":"Fabric 1 description"},"default":{"ar":"مزيج يحافظ على شكله بعد الغسل ويقلّ فيه التجعّد.","en":"A blend that keeps its shape after washing and creases less."}},
    {"id":"stretch","type":"text","label":{"ar":"الخامة 2","en":"Fabric 2"},"default":{"ar":"قماش مرن","en":"Stretch fabric"}},
    {"id":"stretch_how","type":"text","label":{"ar":"وصف الخامة 2","en":"Fabric 2 description"},"default":{"ar":"فيه نسبة من الإيلاستين تسمح بالحركة خلال يوم العمل.","en":"A little elastane lets the fabric move with you through the day."}},
    {"id":"wash","type":"text","label":{"ar":"عنوان الغسل","en":"Washing heading"},"default":{"ar":"الغسل","en":"Washing"}},
    {"id":"heat","type":"text","label":{"ar":"نصيحة 1","en":"Tip 1"},"default":{"ar":"درجة الحرارة","en":"Temperature"}},
    {"id":"heat_how","type":"text","label":{"ar":"شرح النصيحة 1","en":"Tip 1 details"},"default":{"ar":"راجع ملصق العناية لمعرفة أعلى درجة حرارة مناسبة للغسل.","en":"Check the care label for the highest safe washing temperature."}},
    {"id":"colour","type":"text","label":{"ar":"نصيحة 2","en":"Tip 2"},"default":{"ar":"الألوان الداكنة","en":"Dark colours"}},
    {"id":"colour_how","type":"text","label":{"ar":"شرح النصيحة 2","en":"Tip 2 details"},"default":{"ar":"اغسل الكحلي والبترولي منفصلين عن الأبيض في الغسلات الأولى.","en":"Wash navy and teal apart from white for the first few washes."}}
  ]
}
{% endschema %}`;
