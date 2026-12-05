import { styles } from "./styles";

export const STORY = `{% assign s = section.settings %}
<div class="story"><div class="wrap shop">
  <div class="studio">{% if s.photo %}<img src="{{ s.photo | image_url }}" loading="lazy" alt="{{ s.alt }}" sizes="(min-width: 1440px) 760px, (min-width: 760px) 54vw, 100vw">{% endif %}</div>
  <div class="caption"><h2>{{ shop.name }}</h2><p>{{ s.line }}</p><a class="button" href="{{ s.link }}">{{ s.button }}</a></div>
</div></div>

{% stylesheet %}
${styles}
.story { background: var(--sf-paper); color: var(--sf-ink); }
.shop { display: grid; gap: clamp(24px, 4vw, 72px); align-items: center; }
.studio { aspect-ratio: 4 / 3; overflow: hidden; border-radius: var(--sf-radius); background: var(--sf-shelf); }
.studio img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.caption { padding-block-start: 20px; border-block-start: 6px solid var(--sf-sun); }
.caption h2 { font-size: clamp(38px, 5vw, 80px); }
.caption p { margin-block: 12px 24px; max-inline-size: 36ch; font-size: clamp(17px, 1.3vw, 21px); }
@media (min-width: 760px) { .shop { grid-template-columns: 3fr 2fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"عن المتجر","en":"Shop story"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المتجر","en":"Shop photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"معاطف على حامل ورفوف خشبية عليها تريكو","en":"Coats on a rail beside wooden shelves of knitwear"}},
    {"id":"line","type":"text","label":{"ar":"عن المتجر","en":"About the shop"},"default":{"ar":"نبيع معاطف وجواكت وتريكو وأوشحة وقبعات للشتاء بمقاسات مختلفة.","en":"We sell winter coats, jackets, knitwear, scarves and hats in a range of sizes."}},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"من نحن","en":"About us"}},
    {"id":"link","type":"url","label":{"ar":"رابط المتجر","en":"About link"},"default":"/about"}
  ]
}
{% endschema %}`;
