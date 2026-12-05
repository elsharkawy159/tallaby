import { styles } from "./styles";

export const ABOUT = `{% assign s = section.settings %}
<div class="wrap split"><div><h1>{{ s.heading }}</h1><p>{{ s.line }}</p></div>{% if s.photo %}<img src="{{ s.photo | image_url }}" alt="{{ s.alt }}" sizes="(min-width: 760px) 45vw, 92vw" loading="lazy">{% endif %}</div>

{% stylesheet %}
${styles}
p { margin-block-start: 16px; max-inline-size: 45ch; font-size: 20px; }
img { inline-size: 100%; aspect-ratio: 5 / 4; object-fit: cover; border-radius: 18px; }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"عن المشروب","en":"About the drink"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"عن المشروب","en":"About the drink"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"مشروب خضراوات على هيئة مسحوق. اختر نكهتك واخلط الكمية التي تحتاجها بالماء البارد.","en":"Greens in powder form. Pick a flavour and mix as much as you need with cold water."}},
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المطبخ","en":"Kitchen photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"مسحوق أخضر ومكيال خشبي وأوراق طازجة على طاولة المطبخ","en":"Green powder, a wooden scoop and fresh leaves on a kitchen table"}}
  ]
}
{% endschema %}`;
