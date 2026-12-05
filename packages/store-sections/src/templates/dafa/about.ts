import { styles } from "./styles";

export const ABOUT = `{% assign s = section.settings %}
<div class="about"><div class="wrap">
  <header class="stitched"><h1>{{ s.heading }} {{ shop.name }}</h1><p>{{ s.line }}</p><a class="button" href="{{ s.link }}">{{ s.button }}</a></header>
  <div class="album">
    <div>{% if s.photo %}<img loading="lazy" src="{{ s.photo | image_url }}" alt="{{ s.alt }}" sizes="(min-width: 1440px) 830px, (min-width: 760px) 60vw, 100vw">{% endif %}</div>
    <div>{% if s.detail %}<img loading="lazy" src="{{ s.detail | image_url }}" alt="{{ s.detail_alt }}" sizes="(min-width: 1440px) 470px, (min-width: 760px) 34vw, 100vw">{% endif %}</div>
  </div>
</div></div>

{% stylesheet %}
${styles}
.about { background: var(--sf-paper); color: var(--sf-ink); }
header { display: grid; justify-items: start; gap: 16px; padding: clamp(28px, 4vw, 64px); background: var(--sf-ink); color: var(--sf-paper); border-radius: var(--sf-radius); }
header p { max-inline-size: 44ch; font-size: clamp(17px, 1.4vw, 22px); }
header .button { background: var(--sf-paper); color: var(--sf-ink); }
.album { display: grid; gap: clamp(10px, 1.5vw, 24px); margin-block-start: clamp(10px, 1.5vw, 24px); }
.album div { aspect-ratio: 4 / 3; overflow: hidden; border-radius: var(--sf-radius); background: var(--sf-shelf); }
.album img { inline-size: 100%; block-size: 100%; object-fit: cover; }
@media (min-width: 760px) {
  .album { grid-template-columns: 1.8fr 1fr; }
  .album div { aspect-ratio: auto; block-size: clamp(300px, 34vw, 520px); }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"من نحن","en":"About the shop"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"قبل اسم المتجر","en":"Before the shop name"},"default":{"ar":"عن","en":"About"}},
    {"id":"line","type":"text","label":{"ar":"عن المتجر","en":"About the shop"},"default":{"ar":"نبيع معاطف وجواكت وتريكو وأوشحة وقبعات للشتاء بمقاسات وألوان مختلفة.","en":"We sell winter coats, jackets, knitwear, scarves and hats in a range of sizes and colours."}},
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المتجر","en":"Shop photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف صورة المتجر","en":"Shop photo description"},"default":{"ar":"معاطف على حامل ورفوف خشبية عليها تريكو","en":"Coats on a rail beside wooden shelves of knitwear"}},
    {"id":"detail","type":"image_picker","label":{"ar":"صورة التريكو","en":"Knitwear photo"}},
    {"id":"detail_alt","type":"text","label":{"ar":"وصف صورة التريكو","en":"Knitwear photo description"},"default":{"ar":"بلوفرات تريكو مطوية على رف","en":"Chunky sweaters folded on a shelf"}},
    {"id":"link","type":"url","label":{"ar":"رابط الكتالوج","en":"Catalogue link"},"default":"/products"},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"كل المنتجات","en":"All products"}}
  ]
}
{% endschema %}`;
