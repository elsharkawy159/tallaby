import { styles } from "./styles";

export const HERO = `{% assign s = section.settings %}
<div class="hero" dir="{{ shop.dir }}">
  {% if s.wide or s.tall %}<div class="photo">
    <img class="wide" src="{{ s.wide | default: s.tall | image_url }}" alt="{{ s.alt }}" sizes="100vw" loading="lazy">
    <img class="tall" src="{{ s.tall | default: s.wide | image_url }}" alt="{{ s.alt }}" sizes="100vw" loading="eager">
  </div>{% endif %}
  <div class="wrap"><div class="copy">
    {% if s.stars != blank %}<p class="eyebrow">{{ s.stars }}</p>{% endif %}
    <h1>{{ s.heading }}</h1><p>{{ s.line }}</p>
    {% for item in s.items %}<div>{% if item.available %}{% if item.has_options %}<a class="button" href="{{ item.url }}">{{ s.choose }}</a>{% else %}
      <a class="button" href="{{ item.url }}" data-tl-action="buy-now" data-tl-product="{{ item.id }}">{{ s.buy }}</a>
    {% endif %}{% else %}<p>{{ s.sold }}</p>{% endif %}</div>{% endfor %}
  </div></div>
</div>

{% stylesheet %}
${styles}
.hero { background: var(--sf-shelf); color: var(--sf-ink); }
.photo { height: clamp(180px, 28vh, 260px); overflow: hidden; }
.photo img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: center 78%; }
.photo .wide { display: none; }
.hero .wrap { padding-block: 24px 32px; }
.copy { display: grid; gap: 12px; }
.copy > p { max-inline-size: 42ch; }
@media (min-width: 760px) {
  .hero { position: relative; isolation: isolate; display: grid; align-items: center; min-block-size: clamp(480px, 43vw, 720px); }
  .photo { position: absolute; inset: 0; height: auto; z-index: -1; }
  .photo .wide { display: block; object-position: center; }
  .photo .tall { display: none; }
  .hero[dir=rtl] .wide { transform: scaleX(-1); }
  .hero .wrap { inline-size: 100%; }
  .copy { max-inline-size: 48%; gap: 22px; }
  .copy > p { font-size: 19px; }
}
@media (prefers-reduced-motion: no-preference) { .copy { animation: arrive 550ms ease-out; } }
@keyframes arrive { from { opacity: 0.4; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"واجهة المشروب","en":"Drink cover"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تفاح أخضر في كل رشفة","en":"Green apple by the glass"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"مسحوق خضراوات بنكهة التفاح. أضف ماءً بارداً وحرّك.","en":"Apple greens powder. Just add cold water and stir."}},
    {"id":"stars","type":"text","label":{"ar":"تقييم النجوم (مثال)","en":"Star rating (sample)"},"default":{"ar":"★ ٤٫٨ من ٥","en":"★ 4.8 out of 5"}},
    {"id":"items","type":"product_list","label":{"ar":"المنتج المميز","en":"Featured product"},"default":{"source":"featured","limit":1}},
    {"id":"buy","type":"text","label":{"ar":"زر الشراء","en":"Buy button"},"default":{"ar":"اشترِ الآن","en":"Buy now"}},
    {"id":"choose","type":"text","label":{"ar":"زر الخيارات","en":"Options button"},"default":{"ar":"اختر الخيارات","en":"Choose options"}},
    {"id":"sold","type":"text","label":{"ar":"حالة المخزون","en":"Stock status"},"default":{"ar":"نفدت الكمية","en":"Sold out"}},
    {"id":"wide","type":"image_picker","label":{"ar":"صورة أفقية","en":"Landscape photo"}},
    {"id":"tall","type":"image_picker","label":{"ar":"صورة طولية","en":"Portrait photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"عبوة مشروب بجوار كأس مثلّج وشرائح تفاح","en":"A greens pouch beside an iced drink and apple slices"}}
  ]
}
{% endschema %}`;
