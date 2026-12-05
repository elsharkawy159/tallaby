import { styles } from "./styles";

export const ABOUT = `{% assign s = section.settings %}
<div class="about"><div class="wrap">
  <header class="head"><h1>{{ s.heading }} {{ shop.name }}</h1></header>
  <div class="split">
    <div class="text"><p>{{ s.line }}</p><p>{{ s.more }}</p><a class="button" href="{{ s.link }}">{{ s.button }}</a></div>
    <div class="shots">
      <div>{% if s.photo %}<img loading="lazy" src="{{ s.photo | image_url }}" alt="{{ s.alt }}" sizes="(min-width: 1440px) 560px, (min-width: 900px) 40vw, 92vw">{% endif %}</div>
      <div>{% if s.detail %}<img loading="lazy" src="{{ s.detail | image_url }}" alt="{{ s.detail_alt }}" sizes="(min-width: 1440px) 280px, (min-width: 900px) 20vw, 46vw">{% endif %}</div>
    </div>
  </div>
</div></div>

{% stylesheet %}
${styles}
.about { background: var(--sf-paper); }
.split { display: grid; gap: clamp(24px, 4vw, 64px); margin-block-start: clamp(24px, 3vw, 48px); align-items: start; }
.text { display: grid; gap: 16px; justify-items: start; }
.text p { max-inline-size: 46ch; font-size: clamp(17px, 1.4vw, 22px); }
.text p + p { color: var(--sf-muted); font-size: clamp(16px, 1.2vw, 19px); }
.shots { display: grid; grid-template-columns: 2fr 1fr; gap: clamp(8px, 1.2vw, 16px); align-items: end; }
.shots div { overflow: hidden; border-radius: var(--sf-radius); background: var(--sf-shelf); }
.shots div:first-child { aspect-ratio: 4 / 5; }
.shots div:last-child { aspect-ratio: 3 / 4; border-block-start: 6px solid var(--sf-brand); }
.shots img { inline-size: 100%; block-size: 100%; object-fit: cover; }
@media (min-width: 900px) { .split { grid-template-columns: 2fr 3fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"من نحن","en":"About the shop"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"قبل اسم المتجر","en":"Before the shop name"},"default":{"ar":"عن","en":"About"}},
    {"id":"line","type":"text","label":{"ar":"عن المتجر","en":"About the shop"},"default":{"ar":"نبيع السكراب والبالطو الأبيض وأزياء المطبخ والمقهى والاستقبال.","en":"We sell scrubs, lab coats, and kitchen, café and front desk uniforms."}},
    {"id":"more","type":"text","label":{"ar":"تفاصيل","en":"More details"},"default":{"ar":"في صفحة كل منتج تجد الخامة والمقاسات المتاحة.","en":"Each product page lists the fabric and the sizes available."}},
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المتجر","en":"Shop photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف صورة المتجر","en":"Shop photo description"},"default":{"ar":"لفّات قماش على رفوف بجوار طاولة قص","en":"Fabric rolls on shelves beside a cutting table"}},
    {"id":"detail","type":"image_picker","label":{"ar":"صورة البالطو","en":"Lab coat photo"}},
    {"id":"detail_alt","type":"text","label":{"ar":"وصف صورة البالطو","en":"Lab coat photo description"},"default":{"ar":"بالطوان أبيضان على علّاقتين أمام جدار بترولي","en":"Two white lab coats on hangers against a teal wall"}},
    {"id":"link","type":"url","label":{"ar":"رابط الكتالوج","en":"Catalogue link"},"default":"/products"},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"كل المنتجات","en":"All products"}}
  ]
}
{% endschema %}`;
