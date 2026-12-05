import { styles } from "./styles";

/** Four upright photos, each standing on a solid name bar: teal and navy in turn, like colour-coded locker doors. */
export const COLLECTIONS = `{% assign s = section.settings %}
{% if s.groups.size > 0 %}<div class="lines"><div class="wrap">
  <header class="head"><h2>{{ s.heading }}</h2><a class="link" href="{{ s.link }}">{{ s.all }}</a></header>
  <div class="doors">{% for group in s.groups %}
    <a class="door" href="{{ group.url }}">
      <span class="frame">{% if group.image %}<img src="{{ group.image | image_url }}" sizes="(min-width: 1440px) 320px, (min-width: 900px) 23vw, 46vw" alt="" loading="lazy">{% endif %}</span>
      <span class="name">{{ group.title }}</span>
    </a>
  {% endfor %}</div>
</div></div>{% endif %}

{% stylesheet %}
${styles}
.lines { background: var(--sf-paper); }
.doors { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.4vw, 20px); margin-block-start: clamp(20px, 2.4vw, 36px); }
.door { display: flex; flex-direction: column; text-decoration: none; border-radius: var(--sf-radius); overflow: hidden; background: var(--sf-shelf); }
.frame { display: block; aspect-ratio: 4 / 5; overflow: hidden; }
.frame img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.name { display: flex; align-items: center; min-block-size: 56px; padding-inline: clamp(12px, 1.4vw, 20px); background: var(--sf-brand); color: var(--sf-brand-ink); font: 600 clamp(16px, 1.3vw, 21px)/1.35 var(--sf-font-heading); }
.door:nth-child(even) .name { background: var(--sf-ink); }
.door:hover .name { text-decoration: underline; text-underline-offset: 0.24em; }
@media (min-width: 900px) { .doors { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الأقسام","en":"Categories"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تسوّق حسب القسم","en":"Shop by category"}},
    {"id":"all","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"كل المنتجات","en":"All products"}},
    {"id":"link","type":"url","label":{"ar":"رابط المنتجات","en":"Products link"},"default":"/products"},
    {"id":"groups","type":"collection_list","label":{"ar":"الأقسام","en":"Categories"},"default":{"source":"all","limit":4}}
  ]
}
{% endschema %}`;
