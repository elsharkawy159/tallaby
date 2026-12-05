import { styles } from "./styles";

export const HERO = `{% assign s = section.settings %}
<div class="cover{% unless s.wide or s.tall %} bare{% endunless %}" dir="{{ shop.dir }}">
  {% if s.wide or s.tall %}
    {% comment %} Two photos, not a <picture>: the store resizes img only, and a hidden lazy photo is never downloaded. {% endcomment %}
    <div class="photo">
      <img class="wide" src="{{ s.wide | default: s.tall | image_url }}" alt="{{ s.wide_alt }}" sizes="100vw" loading="lazy">
      <img class="tall" src="{{ s.tall | default: s.wide | image_url }}" alt="{{ s.tall_alt }}" sizes="100vw" loading="lazy">
    </div>
  {% endif %}
  <div class="frame"><div class="label stitched">
    <h1>{{ s.heading }}</h1><p>{{ s.line }}</p>
    <a class="button" href="{{ s.link }}">{{ s.button }}</a>
  </div></div>
</div>

{% stylesheet %}
${styles}
.cover { display: flex; flex-direction: column; background: var(--sf-ink); color: var(--sf-paper); }
.photo { aspect-ratio: 4 / 5; overflow: hidden; background: var(--sf-shelf); }
.photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.photo .wide { display: none; }
.photo .tall { object-position: center 70%; }
.frame { box-sizing: border-box; padding-inline: 16px; padding-block-end: 32px; }
.label { box-sizing: border-box; margin-block-start: -72px; padding: 32px 26px 30px; background: var(--sf-ink); border-radius: var(--sf-radius); }
.bare .label { margin-block-start: 32px; }
.label p { margin-block: 14px 24px; font-size: clamp(17px, 1.3vw, 21px); max-inline-size: 34ch; }
.label .button { background: var(--sf-paper); color: var(--sf-ink); }
@media (min-width: 760px) {
  .cover { position: relative; isolation: isolate; display: grid; min-block-size: clamp(540px, 46vw, 800px); }
  .photo { position: absolute; inset: 0; z-index: -1; aspect-ratio: auto; }
  .photo .wide { display: block; object-position: center 55%; }
  .photo .tall { display: none; }
  .cover[dir="rtl"] .wide { transform: scaleX(-1); }
  .frame { display: flex; align-items: center; inline-size: 100%; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(40px, 5vw, 88px) clamp(24px, 4vw, 64px); }
  .label { margin-block-start: 0; inline-size: min(100%, 31rem); padding: clamp(36px, 3.4vw, 56px); }
}
@media (prefers-reduced-motion: no-preference) { .label { animation: settle 600ms ease-out; } }
@keyframes settle { from { opacity: 0.6; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"واجهة الشتاء","en":"Winter cover"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"معاطف وجواكت وتريكو","en":"Coats, jackets and knitwear"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"ملابس شتوية من الصوف والتريكو والأقمشة المبطّنة.","en":"Winter clothes in wool, knit and quilted fabrics."}},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"تسوّق الآن","en":"Shop now"}},
    {"id":"link","type":"url","label":{"ar":"رابط التسوّق","en":"Shop link"},"default":"/products"},
    {"id":"wide","type":"image_picker","label":{"ar":"صورة أفقية","en":"Landscape photograph"}},
    {"id":"wide_alt","type":"text","label":{"ar":"وصف الصورة الأفقية","en":"Landscape photo description"},"default":{"ar":"معطف جملي ووشاح أخضر على شمّاعة خشبية","en":"A camel coat and a green scarf on a wooden coat stand"}},
    {"id":"tall","type":"image_picker","label":{"ar":"صورة طولية","en":"Portrait photograph"}},
    {"id":"tall_alt","type":"text","label":{"ar":"وصف الصورة الطولية","en":"Portrait photo description"},"default":{"ar":"بلوفرات مطوية بالكريمي والجملي والأخضر","en":"Folded sweaters in cream, camel and green"}}
  ]
}
{% endschema %}`;
