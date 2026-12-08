import { styles } from "./styles";

/** Four large photo tiles, two by two, with the category name low on each. */
export const COLLECTIONS = `{% assign s = section.settings %}
{% if s.groups.size > 0 %}<div class="categories"><div class="wrap">
  <h2>{{ s.heading }}</h2>
  <div class="index">{% for group in s.groups %}
    <a class="tile" href="{{ group.url }}">
      {% if group.image %}<img src="{{ group.image | image_url }}" sizes="(min-width: 1440px) 590px, (min-width: 760px) 44vw, 46vw" alt="" loading="lazy">{% endif %}
      <span class="label">{{ group.title }}</span>
    </a>
  {% endfor %}</div>
</div></div>{% endif %}

{% stylesheet %}
${styles}
.categories { background: var(--sf-paper); }
.categories h2 { text-align: center; letter-spacing: 0.04em; }
.index { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-block-start: clamp(18px, 2.5vw, 32px); max-inline-size: 1200px; margin-inline: auto; }
.tile { position: relative; display: block; aspect-ratio: 4 / 5; overflow: hidden; background: var(--sf-shelf); text-decoration: none; border-radius: var(--sf-radius); }
.tile img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.6s ease; }
.tile:hover img { transform: scale(1.04); }
.tile::after { content: ""; position: absolute; inset: 55% 0 0; background: linear-gradient(to top, rgb(0 0 0 / 0.42), transparent); }
.label { position: absolute; inset-inline-start: clamp(12px, 2vw, 24px); inset-block-end: clamp(12px, 2vw, 22px); z-index: 1; color: #ffffff; font: 500 clamp(15px, 1.8vw, 24px)/1.3 var(--sf-font-heading); }
@media (min-width: 760px) { .index { gap: 10px; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأقسام","en":"Collections"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"الأقسام","en":"Collections"}},
    {"id":"groups","type":"collection_list","label":{"ar":"الأقسام","en":"Categories"},"default":{"source":"all","limit":4}}
  ]
}
{% endschema %}`;
