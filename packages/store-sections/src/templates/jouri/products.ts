import { styles } from "./styles";

/** Four product cards (four across, two on phones) with an outlined cart button. */
export const PRODUCTS = `{% assign s = section.settings %}
{% if s.items.size > 0 %}<div class="stock"><div class="wrap">
  <header class="head"><h2>{{ s.heading }}</h2><a class="link" href="{{ s.link }}">{{ s.all }}</a></header>
  <div class="grid">{% for item in s.items %}
    <article>
      <a class="product" href="{{ item.url }}"><span class="stage">{% if item.featured_image %}<img src="{{ item.featured_image | image_url }}" loading="lazy" sizes="(min-width: 1440px) 300px, (min-width: 760px) 22vw, 45vw" alt="">{% endif %}</span>
        <h3>{{ item.title }}</h3>
      </a>
      <p class="price"><bdi>{{ item.price | money }}</bdi>{% if item.on_sale %} <s><bdi>{{ item.compare_at_price | money }}</bdi></s>{% endif %}</p>
      {% if item.available %}<a class="action" href="{{ item.url }}" data-tl-action="add-to-cart" data-tl-product="{{ item.id }}">{% if item.has_options %}{{ s.choose }}{% else %}{{ s.add }}{% endif %}</a>{% else %}<span class="status">{{ s.sold }}</span>{% endif %}
    </article>
  {% endfor %}</div>
</div></div>{% endif %}

{% stylesheet %}
${styles}
.stock { background: var(--sf-paper); }
.head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.head h2 { letter-spacing: 0.04em; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(24px, 3vw, 40px) clamp(10px, 1.6vw, 22px); margin-block-start: 22px; }
article { display: flex; flex-direction: column; align-items: stretch; min-inline-size: 0; }
.product { text-decoration: none; flex-grow: 1; }
.stage { display: block; aspect-ratio: 3 / 4; overflow: hidden; background: var(--sf-shelf); border-radius: var(--sf-radius); }
.stage img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.6s ease; }
article:hover .stage img { transform: scale(1.04); }
h3 { margin-block: 12px 4px; font-weight: 400; font-size: clamp(14px, 1.1vw, 16px); line-height: 1.5; }
.price { font-weight: 600; color: var(--sf-brand); }
.price s { font-weight: 400; color: var(--sf-muted); }
.action, .status { display: flex; align-items: center; justify-content: center; margin-block-start: 10px; padding-inline: 10px; min-block-size: 44px; border-radius: var(--sf-radius); font-size: 14px; }
.action { border: 1px solid var(--sf-brand); color: var(--sf-brand); text-decoration: none; transition: background 0.2s, color 0.2s; }
.action:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.status { color: var(--sf-muted); border: 1px solid var(--sf-line); }
@media (min-width: 760px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"وصل حديثًا","en":"New in"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"وصل حديثًا","en":"New in"}},
    {"id":"items","type":"product_list","label":{"ar":"المنتجات","en":"Products"},"default":{"source":"newest","limit":4}},
    {"id":"all","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"عرض الكل","en":"View all"}},
    {"id":"link","type":"url","label":{"ar":"رابط المنتجات","en":"Products link"},"default":"/products"},
    {"id":"add","type":"text","label":{"ar":"نص الإضافة","en":"Cart action"},"default":{"ar":"أضف إلى السلة","en":"Add to cart"}},
    {"id":"choose","type":"text","label":{"ar":"زر الخيارات","en":"Options action"},"default":{"ar":"اختر المقاس","en":"Choose a size"}},
    {"id":"sold","type":"text","label":{"ar":"نفاد الكمية","en":"Availability"},"default":{"ar":"نفدت الكمية","en":"Sold out"}}
  ]
}
{% endschema %}`;
