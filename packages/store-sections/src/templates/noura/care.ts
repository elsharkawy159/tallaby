import { styles } from "./styles";

export const CARE = `{% assign s = section.settings %}
<div class="care"><div class="wrap"><div class="board">
  {% if s.photo %}<img src="{{ s.photo | image_url }}" alt="{{ s.alt }}" loading="lazy" sizes="(min-width: 1440px) 1312px, (min-width: 760px) 92vw, 150vw">{% endif %}
  <div class="slip" style="--stripe: {{ s.stripe }}"><h2>{{ s.heading }}</h2><p>{{ s.wash }}</p><p>{{ s.dry }}</p></div>
</div></div></div>

{% stylesheet %}
${styles}
.care { background: var(--sf-paper); }
.board { display: grid; align-items: center; justify-items: center; background: var(--sf-sun); border-radius: var(--sf-radius); overflow: hidden; }
.board img { inline-size: 100%; aspect-ratio: 2.35; object-fit: cover; }
.slip { padding: clamp(20px, 3vw, 48px); }
.slip p { margin-block-start: 12px; }
@media (max-width: 759px) { .board img { aspect-ratio: 1.45; object-position: 0 50%; } }
@media (min-width: 760px) {
  .board img, .slip { grid-area: 1 / 1; }
  .slip { position: relative; inline-size: 40%; box-sizing: border-box; background: var(--sf-sun); border-block-start: 6px solid var(--stripe, var(--sf-brand)); }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"العناية بالملابس","en":"Garment care"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"صورة الملابس المطوية","en":"Folded garments"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"قمصان مطوية وبطاقات ألوان على طاولة","en":"Folded shirts and colour samples on a table"}},
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"قبل الغسل","en":"Before you wash"}},
    {"id":"wash","type":"text","label":{"ar":"نصيحة الغسل","en":"Washing advice"},"default":{"ar":"راجع ملصق العناية لمعرفة طريقة الغسل ودرجة الحرارة المناسبة.","en":"Check the care label for the washing method and water temperature."}},
    {"id":"dry","type":"text","label":{"ar":"نصيحة التجفيف","en":"Drying advice"},"default":{"ar":"اتبع رمز التجفيف على الملصق قبل استخدام المجفف.","en":"Check the drying symbol before using a tumble dryer."}},
    {"id":"stripe","type":"color","label":{"ar":"لون الخط","en":"Stripe colour"},"default":"#ae6046"}
  ]
}
{% endschema %}`;
