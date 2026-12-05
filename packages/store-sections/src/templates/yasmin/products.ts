import { paperStyles } from "./paper";

export const PRODUCTS = `{% assign s = section.settings %}
{% if s.items.size > 0 %}
<div class="catalogue"><div class="sheet">
  <div class="heading"><h2>{{ s.title }}</h2><a href="{{ s.link }}">{{ s.all }}</a></div>
  <div class="grid">
    {% for item in s.items %}
      <article>
        <a class="product" href="{{ item.url }}">
          {% if item.featured_image %}<img loading="lazy" src="{{ item.featured_image | image_url }}" alt="" sizes="(min-width: 760px) 23vw, 46vw">{% else %}<span class="blank" aria-hidden="true"></span>{% endif %}
          <h3>{{ item.title }}</h3>
        </a>
        <p>{{ item.price | money }}{% if item.on_sale %} <s>{{ item.compare_at_price | money }}</s>{% endif %}</p>
        {% if item.available %}<a class="order" href="{{ item.url }}" data-tl-action="add-to-cart" data-tl-product="{{ item.id }}">{% if item.has_options %}{{ s.choose }}{% else %}{{ s.add }}{% endif %}</a>
        {% else %}<span>{{ s.sold }}</span>{% endif %}
      </article>
    {% endfor %}
  </div>
</div></div>
{% endif %}

{% stylesheet %}
${paperStyles}
.catalogue { background: var(--sf-shelf); }
.heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.heading a, .order { min-height: 44px; display: inline-flex; align-items: center; color: var(--sf-brand); text-decoration: underline; text-underline-offset: 5px; }
.grid { margin-block-start: 22px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px clamp(12px, 2vw, 32px); }
.product { display: block; width: 100%; flex-grow: 1; text-decoration: none; min-height: 44px; }
.product img, .blank { display: block; width: 100%; aspect-ratio: 1; object-fit: contain; background: #fff; }
s { color: var(--sf-muted); margin-inline-start: 6px; }
.product h3 { font-size: clamp(21px, 2vw, 30px); line-height: 1.3; padding-block: 12px 3px; }
article { display: flex; flex-direction: column; align-items: flex-start; border-block-end: 1px solid var(--sf-line); }
@media (min-width: 760px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"كتالوج الزهور","en":"Flower catalogue"},
  "settings": [
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"أحدث الباقات والزهور","en":"New bouquets and flowers"}},
    {"id":"items","type":"product_list","label":{"ar":"المنتجات","en":"Products"},"default":{"source":"newest","limit":4}},
    {"id":"all","type":"text","label":{"ar":"رابط كل الزهور","en":"View all label"},"default":{"ar":"كل المنتجات","en":"All products"}},
    {"id":"link","type":"url","label":{"ar":"رابط الكتالوج","en":"Catalogue link"},"default":"/products"},
    {"id":"add","type":"text","label":{"ar":"نص الإضافة إلى السلة","en":"Cart action label"},"default":{"ar":"أضف إلى السلة","en":"Add to cart"}},
    {"id":"choose","type":"text","label":{"ar":"نص المنتج ذي الخيارات","en":"Label when there are options"},"default":{"ar":"اختر التفاصيل","en":"Choose options"}},
    {"id":"sold","type":"text","label":{"ar":"نص نفاد الكمية","en":"Out-of-stock label"},"default":{"ar":"نفدت الكمية","en":"Sold out"}}
  ]
}
{% endschema %}`;
