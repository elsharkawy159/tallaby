import { styles } from "./styles";

/** The fabric workroom beside a navy panel with the shop's name. */
export const STORY = `{% assign s = section.settings %}
<div class="story"><div class="wrap"><div class="pair">
  <div class="room">{% if s.photo %}<img src="{{ s.photo | image_url }}" loading="lazy" alt="{{ s.alt }}" sizes="(min-width: 1440px) 760px, (min-width: 900px) 55vw, 92vw">{% endif %}</div>
  <div class="panel"><h2>{{ shop.name }}</h2><p>{{ s.line }}</p><a class="link" href="{{ s.link }}">{{ s.button }}</a></div>
</div></div></div>

{% stylesheet %}
${styles}
.story { background: var(--sf-shelf); }
.pair { display: grid; border-radius: var(--sf-radius); overflow: hidden; }
.room { background: var(--sf-paper); aspect-ratio: 1.4; overflow: hidden; }
.room img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.panel { display: flex; flex-direction: column; justify-content: center; align-items: start; gap: 14px; padding: clamp(24px, 3.6vw, 64px); background: var(--sf-ink); color: var(--sf-paper); }
.panel h2 { color: var(--sf-paper); font-size: clamp(32px, 4vw, 64px); }
.panel p { max-inline-size: 36ch; font-size: clamp(16px, 1.3vw, 20px); }
.panel a:focus-visible { outline-color: var(--sf-paper); }
@media (min-width: 900px) { .pair { grid-template-columns: 7fr 5fr; } .room { aspect-ratio: auto; min-block-size: clamp(380px, 34vw, 560px); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"عن المتجر","en":"Shop story"},
  "settings": [
    {"id":"photo","type":"image_picker","label":{"ar":"صورة المتجر","en":"Shop photo"}},
    {"id":"alt","type":"text","label":{"ar":"وصف الصورة","en":"Photo description"},"default":{"ar":"لفّات قماش بترولي وكحلي وأبيض على رفوف بجوار طاولة قص","en":"Rolls of teal, navy and white fabric on shelves beside a cutting table"}},
    {"id":"line","type":"text","label":{"ar":"عن المتجر","en":"About the shop"},"default":{"ar":"نبيع أزياء العمل للعيادات والمطابخ والمقاهي والمكاتب بألوان ومقاسات مختلفة.","en":"We sell uniforms for clinics, kitchens, cafés and front desks in different colours and sizes."}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link label"},"default":{"ar":"من نحن","en":"About us"}},
    {"id":"link","type":"url","label":{"ar":"رابط المتجر","en":"About link"},"default":"/about"}
  ]
}
{% endschema %}`;
