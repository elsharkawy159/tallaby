import { styles } from "./styles";

export const BUY = `{% assign s = section.settings %}
{% for item in s.items %}<div class="wrap split">
  {% if item.featured_image %}<div class="stage"><img src="{{ item.featured_image | image_url }}" alt="{{ item.title }}" sizes="(min-width: 760px) 44vw, 90vw" loading="lazy"></div>{% endif %}
  <div class="offer"><h2>{{ item.title }}</h2><p>{{ s.line }}</p>
    <p class="price"><bdi>{{ item.price | money }}</bdi>{% if item.on_sale %} <s><bdi>{{ item.compare_at_price | money }}</bdi></s>{% endif %}</p>
    <div class="actions">{% if item.available %}{% if item.has_options %}<a class="button" href="{{ item.url }}">{{ s.choose }}</a>{% else %}
      <a class="button" href="{{ item.url }}" data-tl-action="buy-now" data-tl-product="{{ item.id }}">{{ s.buy }}</a>
      <a class="outline" href="{{ item.url }}" data-tl-action="add-to-cart" data-tl-product="{{ item.id }}">{{ s.add }}</a>
    {% endif %}{% else %}<p>{{ s.sold }}</p>{% endif %}</div>
    <ul><li>{{ s.tick1 }}</li><li>{{ s.tick2 }}</li><li>{{ s.tick3 }}</li></ul>
  </div>
</div>{% endfor %}

{% stylesheet %}
${styles}
.stage { background: var(--sf-stage-bg); border-radius: 20px; overflow: hidden; }
.stage img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; }
.offer { display: grid; gap: 16px; }
.price { font-size: 24px; font-weight: 700; } .price s { font-size: 18px; font-weight: 400; }
.actions, ul { display: flex; flex-wrap: wrap; gap: 10px; }
ul { list-style: none; border-block-start: 1px solid var(--sf-line); padding: 16px 0 0; margin: 4px 0 0; }
li { font-size: 14px; } li::before { content: "✓"; margin-inline-end: 4px; }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"شراء المشروب","en":"Buy panel"},
  "settings": [
    {"id":"items","type":"product_list","label":{"ar":"المنتج المميز","en":"Featured product"},"default":{"source":"featured","limit":1}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"مسحوق خضراوات بالتفاح الأخضر والنعناع، يُخلط بالماء البارد.","en":"A cold-water greens mix with green apple and mint."}},
    {"id":"buy","type":"text","label":{"ar":"زر الشراء","en":"Buy button"},"default":{"ar":"اشترِ الآن","en":"Buy now"}},
    {"id":"choose","type":"text","label":{"ar":"زر الخيارات","en":"Options button"},"default":{"ar":"اختر الخيارات","en":"Choose options"}},
    {"id":"sold","type":"text","label":{"ar":"حالة المخزون","en":"Stock status"},"default":{"ar":"نفدت الكمية","en":"Sold out"}},
    {"id":"add","type":"text","label":{"ar":"زر الإضافة إلى السلة","en":"Add to cart button"},"default":{"ar":"أضف إلى السلة","en":"Add to cart"}},
    {"id":"tick1","type":"text","label":{"ar":"عبوة بسحّاب (مثال)","en":"Zip closure (sample)"},"default":{"ar":"عبوة بسحّاب","en":"Zip closure"}},
    {"id":"tick2","type":"text","label":{"ar":"من دون خلاط (مثال)","en":"No blender (sample)"},"default":{"ar":"من دون خلاط","en":"No blender"}},
    {"id":"tick3","type":"text","label":{"ar":"يُحضّر بالكأس (مثال)","en":"Mix by the glass (sample)"},"default":{"ar":"يُحضّر بالكأس","en":"Mix by the glass"}}
  ]
}
{% endschema %}`;
