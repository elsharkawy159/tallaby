import { paperStyles } from "./paper";

export const COLLECTIONS = `{% assign s = section.settings %}
{% if s.groups.size > 0 %}
<div class="sheet"><h2>{{ s.title }}</h2>
  <div class="plates">
    {% for group in s.groups %}
      <a href="{{ group.url }}" class="plate">
        {% if group.image %}<img src="{{ group.image | image_url }}" alt="" sizes="(min-width: 760px) 28vw, 46vw" loading="lazy">{% else %}<span class="blank" aria-hidden="true"></span>{% endif %}
        <span class="name">{{ group.title }} <i aria-hidden="true">↗</i></span>
      </a>
    {% endfor %}
  </div>
</div>
{% endif %}

{% stylesheet %}
${paperStyles}
.plates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(16px, 2.5vw, 40px); margin-block-start: 24px; align-items: start; }
.plate { display: grid; text-decoration: none; }
.plate img { width: 100%; aspect-ratio: 4/5; object-fit: cover; }
.plate .blank { display: block; aspect-ratio: 4/5; background: var(--sf-shelf); }
.plate .name { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 48px; padding-block: 8px; border-block-end: 1px solid var(--sf-line); font: 500 clamp(21px, 2vw, 32px)/1.35 var(--sf-font-heading); color: var(--sf-brand); }
.plate i { font: 18px var(--sf-font-body); }
.plate:nth-child(even) { margin-block-start: clamp(24px, 4vw, 64px); }
@media (min-width: 760px) { .plates { grid-template-columns: 1.25fr 1fr 1.15fr 1fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"أقسام الزهور","en":"Flower collections"},
  "settings": [
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تسوّق حسب القسم","en":"Shop by category"}},
    {"id":"groups","type":"collection_list","label":{"ar":"الأقسام","en":"Collections"},"default":{"source":"all","limit":4}}
  ]
}
{% endschema %}`;
