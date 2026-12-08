import { styles } from "./styles";

export const ABOUT = `{% assign s = section.settings %}
<div class="about"><div class="wrap">
  <header><h1>{{ s.heading }} {{ shop.name }}</h1><div><p>{{ s.line }}</p><a class="link" href="{{ s.link }}">{{ s.button }}</a></div></header>
  <div class="album">
    <div>{% if s.photo %}<img loading="lazy" src="{{ s.photo | image_url }}" alt="{{ s.alt }}" sizes="(min-width: 1440px) 836px, 59vw">{% endif %}</div>
    <div>{% if s.detail %}<img loading="lazy" src="{{ s.detail | image_url }}" alt="{{ s.detail_alt }}" sizes="(min-width: 1440px) 462px, 33vw">{% endif %}</div>
  </div>
</div></div>

{% stylesheet %}
${styles}
.about { background: var(--sf-paper); }
header { display: grid; align-items: start; gap: 18px; }
header p { max-inline-size: 44ch; font-size: clamp(18px, 1.6vw, 24px); }
.album { display: grid; grid-template-columns: 1.8fr 1fr; gap: clamp(8px, 1.5vw, 24px); margin-block-start: clamp(20px, 3vw, 48px); }
.album div { block-size: clamp(220px, 34vw, 490px); background: var(--sf-shelf); overflow: hidden; border-radius: var(--sf-radius); }
.album div:nth-child(2) { background: var(--sf-sun); }
.album img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: center 60%; }
@media (min-width: 760px) { header { grid-template-columns: 1.8fr 1fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"من نحن","en":"About the shop"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"قبل اسم المتجر","en":"Before the shop name"},"default":{"ar":"عن","en":"About"}},
    {"id":"line","type":"text","label":{"ar":"عن المتجر","en":"About the shop"},"default":{"ar":"نبيع عبايات وأطقمًا وجينز وملابس بيتي نسائية بمقاسات وألوان مختلفة.","en":"We sell women's abayas, sets, jeans and home wear in different sizes and colours."}},
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المتجر","en":"Shop photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف صورة المتجر","en":"Shop photo description"},"default":{"ar":"ملابس نسائية معلّقة على علّاقات","en":"Women's clothes on hangers"}},
    {"id":"detail","type":"image_picker","label":{"ar":"الصورة الثانية","en":"Second photo"}},
    {"id":"detail_alt","type":"text","label":{"ar":"وصف الصورة الثانية","en":"Second photo description"},"default":{"ar":"أقمشة مطوية بألوان هادئة","en":"Folded fabrics in soft colours"}},
    {"id":"link","type":"url","label":{"ar":"رابط الكتالوج","en":"Catalogue link"},"default":"/products"},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"كل المنتجات","en":"All products"}}
  ]
}
{% endschema %}`;
