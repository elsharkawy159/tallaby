import { styles } from "./styles";

/** Four ruled cards on the grey shelf, each with a full-width cart button. */
export const PRODUCTS = `{% assign s = section.settings %}
{% if s.items.size > 0 %}<div class="stock"><div class="wrap">
  <header class="head"><h2>{{ s.heading }}</h2><a class="link" href="{{ s.link }}">{{ s.all }}</a></header>
  <div class="grid">{% for item in s.items %}
    <article>
      <a class="product" href="{{ item.url }}"><span class="stage">{% if item.featured_image %}<img src="{{ item.featured_image | image_url }}" loading="lazy" sizes="(min-width: 1440px) 300px, (min-width: 900px) 21vw, 44vw" alt="">{% endif %}</span>
        <h3>{{ item.title }}</h3>
      </a>
      <p class="price"><bdi>{{ item.price | money }}</bdi>{% if item.on_sale %} <s><bdi>{{ item.compare_at_price | money }}</bdi></s>{% endif %}</p>
      {% if item.available %}<a class="action" href="{{ item.url }}" data-tl-action="add-to-cart" data-tl-product="{{ item.id }}">{% if item.has_options %}{{ s.choose }}{% else %}{{ s.add }}{% endif %}</a>{% else %}<span class="status">{{ s.sold }}</span>{% endif %}
    </article>
  {% endfor %}</div>
</div></div>{% endif %}

{% stylesheet %}
${styles}
.stock { background: var(--sf-shelf); }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(10px, 1.4vw, 20px); margin-block-start: clamp(20px, 2.4vw, 36px); }
article { display: flex; flex-direction: column; min-inline-size: 0; padding: clamp(10px, 1.2vw, 16px); background: var(--sf-paper); border: 1px solid var(--sf-line); border-radius: var(--sf-radius); }
.product { text-decoration: none; flex-grow: 1; }
.stage { display: block; aspect-ratio: 1; overflow: hidden; background: #ffffff; }
.stage img { inline-size: 100%; block-size: 100%; object-fit: contain; }
h3 { margin-block: 12px 6px; font-size: clamp(15px, 1.15vw, 19px); line-height: 1.45; }
.price { font-weight: 600; }
.price s { font-weight: 400; color: var(--sf-muted); }
.action, .status { display: flex; align-items: center; justify-content: center; margin-block-start: 10px; padding-inline: 10px; min-block-size: 44px; border-radius: var(--sf-radius); text-align: center; line-height: 1.3; }
.action { background: var(--sf-brand); color: var(--sf-brand-ink); text-decoration: none; font-weight: 600; }
.action:hover { background: var(--sf-ink); }
.status { background: var(--sf-shelf); color: var(--sf-muted); }
@media (min-width: 900px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"أحدث الأزياء","en":"Newest uniforms"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"أحدث الأزياء","en":"Newest uniforms"}},
    {"id":"items","type":"product_list","label":{"ar":"المنتجات","en":"Products"},"default":{"source":"newest","limit":4}},
    {"id":"all","type":"text","label":{"ar":"رابط الكتالوج","en":"Catalogue label"},"default":{"ar":"كل المنتجات","en":"All products"}},
    {"id":"link","type":"url","label":{"ar":"رابط المنتجات","en":"Products link"},"default":"/products"},
    {"id":"add","type":"text","label":{"ar":"نص الإضافة","en":"Cart action"},"default":{"ar":"أضف إلى السلة","en":"Add to cart"}},
    {"id":"choose","type":"text","label":{"ar":"زر الخيارات","en":"Options action"},"default":{"ar":"اختر الخيارات","en":"Choose options"}},
    {"id":"sold","type":"text","label":{"ar":"نفاد الكمية","en":"Availability"},"default":{"ar":"نفدت الكمية","en":"Sold out"}}
  ]
}
{% endschema %}`;
