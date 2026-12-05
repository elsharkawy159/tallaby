import { styles } from "./styles";

export const HERO = `{% assign s = section.settings %}
<div class="cover" dir="{{ shop.dir }}">
  <div class="intro"><h1>{{ s.heading }}</h1><p>{{ s.line }}</p><a class="button" href="{{ s.link }}">{{ s.button }}</a></div>
  <div class="rack" dir="ltr">
    {% if s.wide %}<img class="wide" src="{{ s.wide | image_url }}" alt="{{ s.wide_alt }}" loading="lazy" sizes="114.4vw">{% endif %}
    {% if s.tall %}<img class="tall" src="{{ s.tall | image_url }}" alt="{{ s.tall_alt }}" loading="lazy" sizes="100vw">{% endif %}
  </div>
</div>

{% stylesheet %}
${styles}
.cover { background: var(--sf-shelf); display: grid; }
.intro { align-self: center; padding-block: clamp(28px, 4vw, 72px); padding-inline: max(clamp(20px, 4vw, 64px), calc((100vw - var(--sf-max-width)) / 2 + 64px)) clamp(16px, 2vw, 40px); }
.intro h1 { max-inline-size: 12em; }
.intro p { margin-block: 12px 22px; font-size: clamp(17px, 1.45vw, 24px); }
.rack { position: relative; overflow: hidden; background: var(--sf-paper); aspect-ratio: 1.55; }
.rack img { position: absolute; inset-block: 0; inset-inline-end: 0; block-size: 100%; object-fit: cover; }
.wide { display: none; }
.tall { inline-size: 100%; object-position: center 69%; }
@media (min-width: 700px) {
  .cover { grid-template-columns: 48% 52%; }
  .rack { aspect-ratio: auto; min-block-size: 37vw; }
  .rack .wide { display: block; inline-size: 220%; max-inline-size: none; max-width: none; }
  .rack .tall { display: none; }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"واجهة الملابس","en":"Shirt rail"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"بلوزات وقمصان نسائية","en":"Women's blouses and shirts"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"ألوان هادئة وقصّات مريحة.","en":"Soft colours and easy cuts."}},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"تسوّق الآن","en":"Shop now"}},
    {"id":"link","type":"url","label":{"ar":"رابط التسوّق","en":"Shop link"},"default":"/products"},
    {"id":"wide","type":"image_picker","label":{"ar":"صورة القمصان","en":"Shirt photograph"}},
    {"id":"wide_alt","type":"text","label":{"ar":"وصف صورة القمصان","en":"Shirt photo description"},"default":{"ar":"قميصان أبيض وأزرق على علّاقتين","en":"A white shirt and a blue shirt on hangers"}},
    {"id":"tall","type":"image_picker","label":{"ar":"صورة الهاتف","en":"Phone photograph"}},
    {"id":"tall_alt","type":"text","label":{"ar":"وصف صورة الهاتف","en":"Phone photo description"},"default":{"ar":"قمصان مطوية بدرجات الأصفر والأزرق والأبيض","en":"Folded shirts in butter yellow, blue and white"}}
  ]
}
{% endschema %}`;
