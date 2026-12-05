import { paperStyles } from "./paper";

export const HERO = `{% assign s = section.settings %}
<div class="cover {% unless s.tall %}no-tall{% endunless %} {% unless s.wide %}no-wide{% endunless %}" dir="{{ shop.dir }}">
  {% if s.wide or s.tall %}
    {% comment %} Two photos, not a <picture>: the store resizes img only, and a hidden lazy photo is never downloaded. {% endcomment %}
    <div class="photo">
      <img class="wide" src="{{ s.wide | default: s.tall | image_url }}" alt="{{ s.alt }}" sizes="100vw" loading="lazy">
      <img class="tall" src="{{ s.tall | default: s.wide | image_url }}" alt="{{ s.alt }}" sizes="100vw" loading="lazy">
    </div>
  {% endif %}
  <div class="sheet cover-copy"><div>
    <h1>{{ s.title }}</h1><p>{{ s.line }}</p>
    <a class="cta" href="{{ s.link }}">{{ s.button }}</a>
  </div></div>
</div>

{% stylesheet %}
${paperStyles}
.cover { position: relative; isolation: isolate; background: var(--sf-shelf); }
.photo { position: absolute; inset: 0; z-index: -1; }
.photo img { width: 100%; height: 100%; object-fit: cover; object-position: center 88%; }
.photo .tall { display: none; }
.cover-copy { min-height: clamp(460px, 43vw, 660px); display: flex; align-items: center; }
.cover-copy > div { max-width: 38%; }
.cover-copy h1 { font-size: clamp(40px, 5.2vw, 80px); }
.cover-copy p { margin-block: 14px 24px; color: var(--sf-ink); }
@media (min-width: 700px) { .cover[dir="rtl"] img { transform: scaleX(-1); } }
@media (prefers-reduced-motion: no-preference) { .cover-copy > div { animation: settle 550ms ease-out; } }
@keyframes settle { from { transform: translateY(6px); } to { transform: translateY(0); } }
@media (min-width: 700px) { .no-wide .photo { inset-inline-start: 54%; } }
@media (max-width: 699px) {
  .photo .wide { display: none; }
  .photo .tall { display: block; object-position: center; }
  .cover-copy { min-height: 640px; padding-block-start: 34px; align-items: flex-start; justify-content: center; text-align: center; }
  .cover-copy h1 { font-size: clamp(36px, 9.4vw, 48px); }
  .cover-copy > div { max-width: 100%; }
  .cover-copy p { margin-block: 8px 14px; }
  .no-tall { display: flex; flex-direction: column; }
  .no-tall .photo { position: static; order: 1; }
  .no-tall .cover-copy { min-height: 0; }
}
.no-wide.no-tall .cover-copy { min-height: 0; }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"واجهة الباقات","en":"Bouquet cover"},
  "settings": [
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"باقات ورد وزهور","en":"Bouquets and fresh flowers"}},
    {"id":"line","type":"text","label":{"ar":"النص التمهيدي","en":"Introduction"},"default":{"ar":"باقات وعلب ورد وزهور في مزهريات.","en":"Bouquets, rose boxes and flowers in vases."}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link text"},"default":{"ar":"تسوّق الآن","en":"Shop now"}},
    {"id":"link","type":"url","label":{"ar":"رابط المتجر","en":"Shop link"},"default":"/products"},
    {"id":"wide","type":"image_picker","label":{"ar":"صورة أفقية","en":"Landscape photograph"}},
    {"id":"tall","type":"image_picker","label":{"ar":"صورة طولية","en":"Portrait photograph"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"باقة ورد على خلفية فاتحة","en":"A bouquet against a pale backdrop"}}
  ]
}
{% endschema %}`;
