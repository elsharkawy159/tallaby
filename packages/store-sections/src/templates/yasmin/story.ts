import { paperStyles } from "./paper";

export const STORY = `{% assign s = section.settings %}
<div class="band"><div class="sheet story">
  {% if s.photo %}<img src="{{ s.photo | image_url }}" alt="{{ s.alt }}" sizes="(min-width: 760px) 44vw, 92vw" loading="lazy">{% endif %}
  <div><span class="rule"></span><h2>{{ s.title }}</h2><p>{{ s.line }}</p><a class="cta" href="{{ s.link }}">{{ s.button }}</a></div>
</div></div>

{% stylesheet %}
${paperStyles}
.band { background: var(--sf-shelf); }
.story { display: grid; align-items: center; gap: clamp(24px, 6vw, 88px); }
.story img { width: 100%; aspect-ratio: 5/4; object-fit: cover; object-position: center 60%; }
.story p { max-width: 40ch; margin-block: 14px 24px; }
@media (min-width: 760px) { .story { grid-template-columns: 1.15fr 1fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"عن المتجر","en":"About the shop"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"الصورة","en":"Photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"توليب وورد في دلاء معدنية","en":"Tulips and roses in metal buckets"}},
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"ورد بألوان وأحجام مختلفة","en":"Flowers in many colours and sizes"}},
    {"id":"line","type":"text","label":{"ar":"النص","en":"Text"},"default":{"ar":"من الوردة الواحدة إلى الباقة الكبيرة.","en":"From a single rose to a large bouquet."}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link text"},"default":{"ar":"من نحن","en":"About us"}},
    {"id":"link","type":"url","label":{"ar":"الرابط","en":"Link"},"default":"/about"}
  ]
}
{% endschema %}`;
