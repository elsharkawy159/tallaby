import { styles } from "./styles";

/** The rail photo with a garment tag over its empty wall; on phones the tag hangs below the stacked uniforms. */
export const HERO = `{% assign s = section.settings %}
<div class="hero" dir="ltr">
  <div class="photo">
    {% if s.wide %}<img class="wide" src="{{ s.wide | image_url }}" alt="{{ s.wide_alt }}" loading="lazy" sizes="100vw">{% endif %}
    {% if s.tall %}<img class="tall" src="{{ s.tall | image_url }}" alt="{{ s.tall_alt }}" loading="lazy" sizes="100vw">{% endif %}
  </div>
  <div class="slot"><div class="tag" dir="{{ shop.dir }}">
    <h1>{{ s.heading }}</h1>
    <p>{{ s.line }}</p>
    <a class="button" href="{{ s.link }}">{{ s.button }}</a>
  </div></div>
</div>

{% stylesheet %}
${styles}
.hero { position: relative; background: var(--sf-shelf); padding-block-end: clamp(32px, 6vw, 56px); }
.photo { background: var(--sf-paper); overflow: hidden; }
.photo img { inline-size: 100%; object-fit: cover; }
.wide { display: none; }
.tall { aspect-ratio: 1; object-position: center bottom; }
.slot { position: relative; margin-block-start: -24px; margin-inline: 16px; }
.tag { position: relative; box-sizing: border-box; padding: 40px 24px 28px; background: var(--sf-paper); border-block-start: 6px solid var(--sf-brand); border-radius: var(--sf-radius); box-shadow: 0 1px 0 var(--sf-line); }
.tag::before { content: ""; position: absolute; inset-block-start: 14px; inset-inline-start: 24px; inline-size: 10px; block-size: 10px; border-radius: 50%; border: 2px solid var(--sf-line); }
.tag p { margin-block: 12px 24px; font-size: clamp(17px, 1.35vw, 22px); color: var(--sf-muted); max-inline-size: 30ch; }
@media (min-width: 600px) {
  .wide { display: block; aspect-ratio: 1.6; object-position: 72% center; }
  .tall { display: none; }
  .slot { margin-inline: clamp(24px, 6vw, 64px); max-inline-size: 560px; }
}
@media (min-width: 960px) {
  .hero { display: grid; padding-block-end: 0; }
  .photo, .slot { grid-area: 1 / 1; }
  .wide { aspect-ratio: 1.9; object-position: right 60%; }
  .slot { align-self: center; justify-self: start; margin: 0; margin-inline-start: max(clamp(24px, 4vw, 64px), calc((100vw - var(--sf-max-width, 1440px)) / 2 + 64px)); inline-size: min(36vw, 560px); }
  .tag { padding: clamp(44px, 3.4vw, 60px) clamp(28px, 2.8vw, 48px) clamp(32px, 2.8vw, 48px); }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"واجهة المتجر","en":"Uniform rail"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"سكراب وبالطو وأزياء العمل","en":"Scrubs, lab coats and workwear"}},
    {"id":"line","type":"text","label":{"ar":"الوصف","en":"Description"},"default":{"ar":"قصّات عملية وخامات للاستخدام اليومي.","en":"Practical cuts in fabrics made for daily wear."}},
    {"id":"button","type":"text","label":{"ar":"نص الزر","en":"Button label"},"default":{"ar":"تسوّق الآن","en":"Shop now"}},
    {"id":"link","type":"url","label":{"ar":"رابط التسوّق","en":"Shop link"},"default":"/products"},
    {"id":"wide","type":"image_picker","label":{"ar":"الصورة العريضة","en":"Wide photograph"}},
    {"id":"wide_alt","type":"text","label":{"ar":"وصف الصورة العريضة","en":"Wide photo description"},"default":{"ar":"طقم سكراب بترولي وبالطو أبيض على علّاقات معدنية","en":"A teal scrub set and a white lab coat on steel hangers"}},
    {"id":"tall","type":"image_picker","label":{"ar":"صورة الهاتف","en":"Phone photograph"}},
    {"id":"tall_alt","type":"text","label":{"ar":"وصف صورة الهاتف","en":"Phone photo description"},"default":{"ar":"أطقم سكراب مطوية بالبترولي والكحلي والأبيض","en":"Folded scrubs in teal, navy and white"}}
  ]
}
{% endschema %}`;
