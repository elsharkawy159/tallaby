import { styles } from "./styles";

export const COLLECTIONS = `{% assign s = section.settings %}
{% if s.groups.size > 0 %}<div class="categories"><div class="wrap">
  <header class="head"><h2>{{ s.heading }}</h2><a class="link" href="{{ s.link }}">{{ s.all }}</a></header>
  <div class="rail">{% for group in s.groups %}
    <a class="tile" href="{{ group.url }}">
      <span class="frame">{% if group.image %}<img src="{{ group.image | image_url }}" sizes="(min-width: 1440px) 320px, (min-width: 760px) 23vw, 46vw" alt="" loading="lazy">{% endif %}</span>
      <span class="tag">{{ group.title }}</span>
    </a>
  {% endfor %}</div>
</div></div>{% endif %}

{% stylesheet %}
${styles}
.categories { background: var(--sf-paper); color: var(--sf-ink); }
.head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 8px 20px; }
.rail { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px clamp(12px, 1.6vw, 24px); margin-block-start: clamp(20px, 2.4vw, 36px); }
.tile { display: flex; flex-direction: column; align-items: start; min-inline-size: 0; text-decoration: none; }
.frame { display: block; inline-size: 100%; aspect-ratio: 3 / 4; overflow: hidden; border-radius: var(--sf-radius); background: var(--sf-shelf); }
.frame img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.tag { position: relative; box-sizing: border-box; max-inline-size: calc(100% - 20px); margin-block-start: -24px; margin-inline-start: 10px; display: flex; align-items: center; gap: 10px; min-block-size: 48px; padding-block: 8px; padding-inline: 12px 16px; background: var(--sf-paper); border: 1px solid var(--sf-line); border-radius: var(--sf-radius); font: 600 clamp(18px, 1.6vw, 25px)/1.3 var(--sf-font-heading); }
.tag::before { content: ""; flex: none; inline-size: 9px; block-size: 9px; border-radius: 50%; border: 2px solid var(--sf-sun); background: var(--sf-shelf); }
.tile:hover .tag { text-decoration: underline; }
@media (min-width: 760px) { .rail { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"أقسام على بطاقات","en":"Hang-tag categories"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تسوّق حسب القسم","en":"Shop by category"}},
    {"id":"groups","type":"collection_list","label":{"ar":"الأقسام","en":"Categories"},"default":{"source":"all","limit":4}},
    {"id":"all","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"كل المنتجات","en":"All products"}},
    {"id":"link","type":"url","label":{"ar":"رابط المنتجات","en":"Products link"},"default":"/products"}
  ]
}
{% endschema %}`;
