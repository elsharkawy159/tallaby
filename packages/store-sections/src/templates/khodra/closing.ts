import { styles } from "./styles";

export const CLOSING = `{% assign s = section.settings %}
<div class="closing">{% if s.photo %}<img src="{{ s.photo | image_url }}" alt="" sizes="100vw" loading="lazy">{% endif %}<div class="wrap"><h2>{{ s.top }}<br>{{ s.bottom }}</h2><a class="button" href="#buy">{{ s.button }}</a></div></div>

{% stylesheet %}
${styles}
.closing { position: relative; isolation: isolate; text-align: center; background: var(--sf-shelf); }
.closing img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -1; }
.closing h2 { font-size: clamp(42px, 6.5vw, 98px); color: var(--sf-ink); }
.closing .button { margin-block-start: 20px; }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"دعوة للشراء","en":"Closing call"},
  "settings": [
    {"id":"top","type":"text","label":{"ar":"السطر الأول","en":"First line"},"default":{"ar":"مكيال واحد.","en":"One scoop."}},
    {"id":"bottom","type":"text","label":{"ar":"السطر الثاني","en":"Second line"},"default":{"ar":"كأس على ذوقك.","en":"Your kind of glass."}},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"اطلب المشروب","en":"Get the greens"}},
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المكونات","en":"Ingredient scene"}}
  ]
}
{% endschema %}`;
