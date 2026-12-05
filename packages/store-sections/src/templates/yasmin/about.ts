import { paperStyles } from "./paper";

export const ABOUT = `{% assign s = section.settings %}
<div class="sheet spread">
  <div><span class="rule"></span><h1>{{ s.title }} {{ shop.name }}</h1><p>{{ s.line }}</p><p>{{ s.detail }}</p><a href="{{ s.link }}" class="cta">{{ s.button }}</a></div>
  {% if s.photo %}<img src="{{ s.photo | image_url }}" alt="{{ s.alt }}" sizes="(min-width: 740px) 44vw, 92vw" loading="lazy">{% endif %}
</div>

{% stylesheet %}
${paperStyles}
.spread { display: grid; align-items: center; gap: clamp(28px, 7vw, 100px); }
.spread p { max-width: 42ch; margin-block: 18px; }
.spread img { width: 100%; max-height: 620px; aspect-ratio: 4/5; object-fit: cover; }
@media (min-width: 740px) { .spread { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"من نحن","en":"About the shop"},
  "settings": [
    {"id":"title","type":"text","label":{"ar":"كلمة قبل اسم المتجر","en":"Words before the store name"},"default":{"ar":"عن","en":"About"}},
    {"id":"line","type":"text","label":{"ar":"النص التمهيدي","en":"Introduction"},"default":{"ar":"نقدّم باقات ورد وعلب وزهورًا في مزهريات، بألوان وأحجام مختلفة.","en":"We sell bouquets, rose boxes and flowers in vases, in different colours and sizes."}},
    {"id":"detail","type":"text","label":{"ar":"النص الإضافي","en":"Additional text"},"default":{"ar":"تصفّح الأقسام لاختيار ما يناسبك.","en":"Browse the categories to find the one you want."}},
    {"id":"photo","type":"image_picker","label":{"ar":"الصورة","en":"Photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"توليب وورد في دلاء معدنية","en":"Tulips and roses in metal buckets"}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link text"},"default":{"ar":"كل المنتجات","en":"All products"}},
    {"id":"link","type":"url","label":{"ar":"الرابط","en":"Link"},"default":"/products"}
  ]
}
{% endschema %}`;
