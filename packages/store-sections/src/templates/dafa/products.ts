import { styles } from "./styles";

export const PRODUCTS = `{% assign s = section.settings %}
{% if s.items.size > 0 %}<div class="stock"><div class="wrap">
  <header class="head"><h2>{{ s.heading }}</h2><a class="link" href="{{ s.link }}">{{ s.all }}</a></header>
  <div class="grid">{% for item in s.items %}
    <article>
      <a class="product" href="{{ item.url }}"><span class="stage">{% if item.featured_image %}<img src="{{ item.featured_image | image_url }}" loading="lazy" sizes="(min-width: 1440px) 320px, (min-width: 760px) 22vw, 45vw" alt="">{% endif %}</span>
        <h3>{{ item.title }}</h3>
      </a>
      <p class="price"><bdi>{{ item.price | money }}</bdi>{% if item.on_sale %} <s><bdi>{{ item.compare_at_price | money }}</bdi></s>{% endif %}</p>
      {% if item.available %}<a class="action" href="{{ item.url }}" data-tl-action="add-to-cart" data-tl-product="{{ item.id }}">{% if item.has_options %}{{ s.choose }}{% else %}{{ s.add }}{% endif %}</a>{% else %}<span class="status">{{ s.sold }}</span>{% endif %}
    </article>
  {% endfor %}</div>
</div></div>{% endif %}

{% stylesheet %}
${styles}
.stock { background: var(--sf-shelf); color: var(--sf-ink); }
.head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 8px 20px; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(28px, 3vw, 48px) clamp(12px, 1.6vw, 24px); margin-block-start: clamp(20px, 2.4vw, 36px); }
article { display: flex; flex-direction: column; min-inline-size: 0; }
.product { flex-grow: 1; text-decoration: none; }
.stage { display: block; aspect-ratio: 1; overflow: hidden; border-radius: var(--sf-radius); background: #ffffff; }
.stage img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.product h3 { margin-block: 14px 4px; font: 500 clamp(16px, 1.25vw, 20px)/1.5 var(--sf-font-body); }
.product:hover h3 { text-decoration: underline; }
.price { font-weight: 700; }
.price s { font-weight: 400; color: var(--sf-muted); }
.action, .status { display: flex; align-items: center; justify-content: center; margin-block-start: 12px; min-block-size: 44px; padding-inline: 10px; border-radius: var(--sf-radius); text-align: center; }
.action { border: 1.5px solid var(--sf-ink); color: var(--sf-ink); text-decoration: none; font-weight: 600; }
.action:hover { background: var(--sf-ink); color: var(--sf-paper); }
.status { color: var(--sf-muted); border: 1px dashed var(--sf-line); }
@media (min-width: 760px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"وصل حديثًا","en":"New in"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"وصل حديثًا","en":"New in"}},
    {"id":"items","type":"product_list","label":{"ar":"المنتجات","en":"Products"},"default":{"source":"newest","limit":4}},
    {"id":"all","type":"text","label":{"ar":"رابط الكتالوج","en":"Catalogue label"},"default":{"ar":"كل المنتجات","en":"All products"}},
    {"id":"link","type":"url","label":{"ar":"رابط المنتجات","en":"Products link"},"default":"/products"},
    {"id":"add","type":"text","label":{"ar":"نص الإضافة","en":"Cart action"},"default":{"ar":"أضف إلى السلة","en":"Add to cart"}},
    {"id":"choose","type":"text","label":{"ar":"زر الخيارات","en":"Options action"},"default":{"ar":"اختر الخيارات","en":"Choose options"}},
    {"id":"sold","type":"text","label":{"ar":"نفاد الكمية","en":"Availability"},"default":{"ar":"نفدت الكمية","en":"Sold out"}}
  ]
}
{% endschema %}`;
