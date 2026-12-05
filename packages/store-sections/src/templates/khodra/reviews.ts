import { styles } from "./styles";

export const REVIEWS = `{% assign s = section.settings %}
{% if s.show %}<div class="reviews"><div class="wrap"><h2>{{ s.heading }}</h2><div class="voices">
  <figure><blockquote>{{ s.quote0 }}</blockquote><figcaption>{{ s.by0 }}</figcaption></figure>
  <figure><blockquote>{{ s.quote1 }}</blockquote><figcaption>{{ s.by1 }}</figcaption></figure>
  <figure><blockquote>{{ s.quote2 }}</blockquote><figcaption>{{ s.by2 }}</figcaption></figure>
</div></div></div>{% endif %}

{% stylesheet %}
${styles}
.reviews { background: var(--sf-ink); color: var(--sf-paper); }
.voices { display: grid; gap: 28px; margin-block-start: 32px; }
figure { border-block-start: 1px solid currentColor; padding-block-start: 18px; }
blockquote { font-size: clamp(18px, 1.7vw, 26px); } figcaption { margin-block-start: 14px; opacity: 0.85; }
@media (min-width: 760px) { .voices { grid-template-columns: repeat(3, minmax(0,1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"آراء المتسوقين","en":"Customer reviews"},
  "settings": [
    {"id":"show","type":"checkbox","label":{"ar":"عرض الآراء (مثال)","en":"Show reviews (sample)"},"default":true},
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"كيف يفضّلونه؟","en":"How they mix it"}},
    {"id":"quote0","type":"text","label":{"ar":"الرأي 1 (مثال)","en":"Review 1 (sample)"},"default":{"ar":"أحب نكهة التفاح مع الثلج. أضيف النعناع أحياناً.","en":"I like the apple flavour over ice. Sometimes I add fresh mint."}},
    {"id":"by0","type":"text","label":{"ar":"الاسم والمدينة (مثال)","en":"Name and city (sample)"},"default":{"ar":"مريم ع. · القاهرة","en":"Mariam A. · Cairo"}},
    {"id":"quote1","type":"text","label":{"ar":"الرأي 2 (مثال)","en":"Review 2 (sample)"},"default":{"ar":"آخذ الكيس إلى المكتب وأخلط منه كأساً عند الغداء.","en":"I keep the pouch at work and mix a glass at lunch."}},
    {"id":"by1","type":"text","label":{"ar":"الاسم والمدينة (مثال)","en":"Name and city (sample)"},"default":{"ar":"عمر س. · الإسكندرية","en":"Omar S. · Alexandria"}},
    {"id":"quote2","type":"text","label":{"ar":"الرأي 3 (مثال)","en":"Review 3 (sample)"},"default":{"ar":"أضيف الماء أولاً ثم المسحوق. هكذا يسهل تحريكه.","en":"Water first, then powder. It stirs more easily that way."}},
    {"id":"by2","type":"text","label":{"ar":"الاسم والمدينة (مثال)","en":"Name and city (sample)"},"default":{"ar":"سلمى م. · الجيزة","en":"Salma M. · Giza"}}
  ]
}
{% endschema %}`;
