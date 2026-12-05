import { paperStyles } from "./paper";

export const CARE = `{% assign s = section.settings %}
<div class="sheet">
  {% if s.photo %}<img class="bench" src="{{ s.photo | image_url }}" alt="{{ s.alt }}" sizes="(min-width: 1360px) 1210px, 92vw" loading="lazy">{% endif %}
  <div class="note"><div><h2>{{ s.title }}</h2><a class="more" href="{{ s.link }}">{{ s.button }}</a></div><div><h3>{{ s.vase }}</h3><p>{{ s.water }}</p></div><div><h3>{{ s.stem }}</h3><p>{{ s.leaves }}</p></div></div>
</div>

{% stylesheet %}
${paperStyles}
.bench { width: 100%; aspect-ratio: 3.6; object-fit: cover; }
.note { display: grid; gap: 22px; padding-block-start: 26px; border-block-start: 4px solid var(--sf-sun); }
.more { display: inline-flex; align-items: center; min-height: 44px; color: var(--sf-brand); text-decoration: underline; text-underline-offset: 5px; }
.note h3 { font-size: 26px; }
@media (min-width: 760px) { .note { grid-template-columns: 1.2fr 1fr 1fr; } }
@media (max-width: 759px) { .bench { aspect-ratio: 1.8; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"العناية بالزهور","en":"Cut-flower care"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"صورة طاولة الزهور","en":"Flower bench photograph"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"طاولة تنسيق الزهور عليها مقص وبكرات شرائط","en":"Florist’s bench with shears and spools of ribbon"}},
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"العناية بالزهور المقطوفة","en":"Caring for cut flowers"}},
    {"id":"vase","type":"text","label":{"ar":"عنوان نصيحة الماء","en":"Water care heading"},"default":{"ar":"ماء المزهرية","en":"Vase water"}},
    {"id":"water","type":"text","label":{"ar":"نصيحة الماء","en":"Water care instructions"},"default":{"ar":"استخدم مزهرية نظيفة وغيّر الماء عندما يتعكّر.","en":"Start with a clean vase and change the water when it turns cloudy."}},
    {"id":"stem","type":"text","label":{"ar":"عنوان نصيحة السيقان","en":"Stem care heading"},"default":{"ar":"الأوراق والسيقان","en":"Leaves and stems"}},
    {"id":"leaves","type":"text","label":{"ar":"نصيحة السيقان","en":"Stem care instructions"},"default":{"ar":"أزل الأوراق التي يغمرها الماء وقصّ أطراف السيقان قبل وضعها في المزهرية.","en":"Remove leaves below the waterline and trim the stems before placing them in the vase."}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link text"},"default":{"ar":"أسئلة عن الزهور","en":"Flower questions"}},
    {"id":"link","type":"url","label":{"ar":"الرابط","en":"Link"},"default":"/faq"}
  ]
}
{% endschema %}`;
