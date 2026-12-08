import { styles } from "./styles";

/** Full-bleed photo (or the seller's own video) with the title, a line and a rose button low in the centre. */
export const HERO = `{% assign s = section.settings %}
<div class="cover">
  <div class="media">
    {% if s.video != blank %}{% store_element 'video', url: s.video, poster: s.wide, background: true, autoplay: true, muted: true, loop: true, controls: false, class: 'film' %}{% else %}
    {% if s.wide %}<img class="wide" src="{{ s.wide | image_url }}" alt="{{ s.alt }}" sizes="100vw">{% endif %}
    {% if s.tall %}<img class="tall" src="{{ s.tall | image_url }}" alt="{{ s.alt }}" sizes="100vw">{% endif %}{% endif %}
  </div>
  <div class="shade"></div>
  <div class="intro"><h1>{{ s.heading }}</h1><p>{{ s.line }}</p><a class="button" href="{{ s.link }}">{{ s.button }}</a></div>
</div>

{% stylesheet %}
${styles}
.cover { position: relative; display: grid; align-items: end; justify-items: center; min-block-size: 75svh; overflow: hidden; background: var(--sf-brand); isolation: isolate; }
.media { position: absolute; inset: 0; z-index: -2; }
.media img, .media .film, .media video { inline-size: 100%; block-size: 100%; object-fit: cover; }
.media .film { position: absolute; inset: 0; }
.wide { display: none; }
.shade { position: absolute; inset: 0; z-index: -1; background: linear-gradient(to top, rgb(0 0 0 / 0.45), rgb(0 0 0 / 0.1) 55%); }
.intro { display: grid; justify-items: center; gap: 16px; padding: 0 20px clamp(56px, 9svh, 100px); text-align: center; }
.intro h1, .intro p { color: #ffffff; }
.intro p { font-size: clamp(14px, 1.4vw, 20px); }
@media (min-width: 760px) {
  .cover { min-block-size: 90svh; }
  .wide { display: block; }
  .tall { display: none; }
  .intro { gap: 22px; }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"الواجهة","en":"Hero"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"عبايات وأطقم وملابس بيتي","en":"Abayas, sets and home wear"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"عبايات - أطقم - جينز - ملابس بيتي","en":"Abayas - Sets - Jeans - Home wear"}},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"تسوّق الآن","en":"Shop now"}},
    {"id":"link","type":"url","label":{"ar":"رابط الزر","en":"Button link"},"default":"/products"},
    {"id":"wide","type":"image_picker","label":{"ar":"صورة الكمبيوتر","en":"Desktop photo"}},
    {"id":"tall","type":"image_picker","label":{"ar":"صورة الهاتف","en":"Phone photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"ملابس نسائية معلّقة على علّاقات","en":"Women's clothes on hangers"}},
    {"id":"video","type":"video_url","accept":["file","youtube","vimeo"],"label":{"ar":"فيديو الخلفية (اختياري)","en":"Background video (optional)"}}
  ]
}
{% endschema %}`;
