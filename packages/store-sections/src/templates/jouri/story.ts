import { styles } from "./styles";

/** The shop's line beside one tall photo, with a soft beige button. */
export const STORY = `{% assign s = section.settings %}
<div class="story"><div class="wrap split">
  <div class="photo">{% if s.photo %}<img src="{{ s.photo | image_url }}" loading="lazy" alt="{{ s.alt }}" sizes="(min-width: 1440px) 640px, (min-width: 760px) 45vw, 92vw">{% endif %}</div>
  <div class="copy"><h2>{{ shop.name }}</h2><p class="title">{{ s.title }}</p><p>{{ s.line }}</p><a class="button soft" href="{{ s.link }}">{{ s.button }}</a></div>
</div></div>

{% stylesheet %}
${styles}
.story { background: var(--sf-paper); }
.split { display: grid; gap: clamp(22px, 5vw, 64px); align-items: center; max-inline-size: 1280px; }
.photo { aspect-ratio: 4 / 5; overflow: hidden; background: var(--sf-shelf); border-radius: var(--sf-radius); }
.photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.copy { display: grid; justify-items: start; gap: 16px; }
.copy h2 { font-size: clamp(28px, 3vw, 44px); }
.title { font: 500 clamp(18px, 1.6vw, 24px)/1.5 var(--sf-font-heading); color: var(--sf-ink); }
.copy p:not(.title) { color: var(--sf-muted); max-inline-size: 46ch; }
@media (min-width: 760px) { .split { grid-template-columns: 1fr 1fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"عن المتجر","en":"Shop story"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"الصورة","en":"Photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"أقمشة مطوية بألوان هادئة","en":"Folded fabrics in soft colours"}},
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Title"},"default":{"ar":"أناقتك تبدأ من هنا","en":"Elegance starts here"}},
    {"id":"line","type":"text","label":{"ar":"النص","en":"Text"},"default":{"ar":"نختار عبايات وأطقمًا وجينز وملابس بيتي بتطريز وخامات متنوعة لإطلالات تناسب كل الأوقات.","en":"We choose abayas, sets, jeans and home wear in many fabrics and embroideries, for looks that suit any moment."}},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"اعرف المزيد","en":"See more"}},
    {"id":"link","type":"url","label":{"ar":"رابط الزر","en":"Button link"},"default":"/about"}
  ]
}
{% endschema %}`;
