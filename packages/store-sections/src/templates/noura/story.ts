import { styles } from "./styles";

export const STORY = `{% assign s = section.settings %}
<div class="story"><div class="wrap shop">
  <div class="caption" style="--stripe: {{ s.stripe }}"><h2>{{ shop.name }}</h2><p>{{ s.line }}</p><a class="link" href="{{ s.link }}">{{ s.button }}</a></div>
  <div class="studio">{% if s.photo %}<img src="{{ s.photo | image_url }}" loading="lazy" alt="{{ s.alt }}" sizes="(min-width: 1440px) 740px, (min-width: 760px) 52vw, 90vw">{% endif %}</div>
</div></div>

{% stylesheet %}
${styles}
.story { background: var(--sf-shelf); }
.shop { display: grid; align-items: center; gap: clamp(24px, 4vw, 64px); }
.caption { border-inline-start: 8px solid var(--stripe, var(--sf-brand)); padding-inline-start: clamp(16px, 2vw, 32px); }
.caption h2 { font-size: clamp(36px, 6vw, 90px); }
.caption p { margin-block: 8px; max-inline-size: 34ch; }
.studio { aspect-ratio: 1.65; overflow: hidden; background: var(--sf-paper); border-radius: var(--sf-radius); }
.studio img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: center 62%; }
@media (min-width: 760px) { .shop { grid-template-columns: 2fr 3fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"عن المتجر","en":"Shop story"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المتجر","en":"Shop photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"قمصان معلّقة بجوار طاولة ملابس مطوية","en":"A rail of shirts beside a table of folded clothes"}},
    {"id":"line","type":"text","label":{"ar":"عن المتجر","en":"About the shop"},"default":{"ar":"نبيع بلوزات وقمصانًا وأطقمًا نسائية بألوان ومقاسات مختلفة.","en":"We sell women's blouses, shirts and matching sets in different colours and sizes."}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"من نحن","en":"About us"}},
    {"id":"link","type":"url","label":{"ar":"رابط المتجر","en":"About link"},"default":"/about"},
    {"id":"stripe","type":"color","label":{"ar":"لون الخط","en":"Stripe colour"},"default":"#ae6046"}
  ]
}
{% endschema %}`;
