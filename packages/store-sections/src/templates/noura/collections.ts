import { styles } from "./styles";

export const COLLECTIONS = `{% assign s = section.settings %}
{% if s.groups.size > 0 %}<div class="categories"><div class="wrap">
  <h2>{{ s.heading }}</h2>
  <div class="index">{% for group in s.groups %}
    <a class="tile" href="{{ group.url }}">
      <span class="frame">{% if group.image %}<img src="{{ group.image | image_url }}" sizes="(min-width: 1440px) 300px, (min-width: 700px) 21vw, 42vw" alt="" loading="lazy">{% endif %}</span>
      <span class="label">{{ group.title }}</span>
    </a>
  {% endfor %}</div>
</div></div>{% endif %}

{% stylesheet %}
${styles}
.categories { background: var(--sf-paper); }
.index { display: grid; gap: 10px; margin-block-start: 24px; }
.tile { display: grid; grid-template-columns: 46% 1fr; overflow: hidden; align-items: stretch; color: var(--sf-ink); border-radius: var(--sf-radius); background: var(--sf-shelf); text-decoration: none; }
.tile:nth-child(2), .tile:nth-child(3) { background: var(--sf-sun); }
.frame { display: block; aspect-ratio: 1.05; background: color-mix(in srgb, var(--sf-paper) 45%, transparent); overflow: hidden; }
.frame img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: center 40%; }
.label { align-self: end; padding: clamp(14px, 2vw, 32px); font: 600 clamp(21px, 2.5vw, 40px)/1.3 var(--sf-font-heading); }
.tile:hover .label { text-decoration: underline; }
@media (min-width: 700px) { .index { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"دليل الأقسام","en":"Category index"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تسوّق حسب القسم","en":"Shop by category"}},
    {"id":"groups","type":"collection_list","label":{"ar":"الأقسام","en":"Categories"},"default":{"source":"all","limit":4}}
  ]
}
{% endschema %}`;
