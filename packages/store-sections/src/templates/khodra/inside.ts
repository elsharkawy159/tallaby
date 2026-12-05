import { styles } from "./styles";

export const INSIDE = `{% assign s = section.settings %}
<div class="inside"><div class="wrap"><h2>{{ s.heading }}</h2><div class="grid">
  <figure>{% if s.photo0 %}<img src="{{ s.photo0 | image_url }}" alt="" sizes="(min-width: 900px) 15vw, 43vw" loading="lazy">{% endif %}<figcaption><h3>{{ s.name0 }}</h3><p>{{ s.note0 }}</p></figcaption></figure>
  <figure>{% if s.photo1 %}<img src="{{ s.photo1 | image_url }}" alt="" sizes="(min-width: 900px) 15vw, 43vw" loading="lazy">{% endif %}<figcaption><h3>{{ s.name1 }}</h3><p>{{ s.note1 }}</p></figcaption></figure>
  <figure>{% if s.photo2 %}<img src="{{ s.photo2 | image_url }}" alt="" sizes="(min-width: 900px) 15vw, 43vw" loading="lazy">{% endif %}<figcaption><h3>{{ s.name2 }}</h3><p>{{ s.note2 }}</p></figcaption></figure>
  <figure>{% if s.photo3 %}<img src="{{ s.photo3 | image_url }}" alt="" sizes="(min-width: 900px) 15vw, 43vw" loading="lazy">{% endif %}<figcaption><h3>{{ s.name3 }}</h3><p>{{ s.note3 }}</p></figcaption></figure>
  <figure>{% if s.photo4 %}<img src="{{ s.photo4 | image_url }}" alt="" sizes="(min-width: 900px) 15vw, 43vw" loading="lazy">{% endif %}<figcaption><h3>{{ s.name4 }}</h3><p>{{ s.note4 }}</p></figcaption></figure>
  <figure>{% if s.photo5 %}<img src="{{ s.photo5 | image_url }}" alt="" sizes="(min-width: 900px) 15vw, 43vw" loading="lazy">{% endif %}<figcaption><h3>{{ s.name5 }}</h3><p>{{ s.note5 }}</p></figcaption></figure>
</div></div></div>

{% stylesheet %}
${styles}
.inside { background: var(--sf-shelf); }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 14px; margin-block-start: 32px; }
figure img { inline-size: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 50%; }
figcaption { text-align: center; margin-block-start: 12px; }
figcaption h3 { font-size: 20px; }
@media (min-width: 900px) { .grid { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"المكونات","en":"Ingredients"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"داخل المكيال","en":"Inside the scoop"}},
    {"id":"photo0","type":"image_picker","label":{"ar":"صورة سبانخ","en":"Spinach photo"}},
    {"id":"name0","type":"text","label":{"ar":"اسم المكوّن ١","en":"Ingredient 1 name"},"default":{"ar":"سبانخ","en":"Spinach"}},
    {"id":"note0","type":"text","label":{"ar":"وصف المكوّن ١","en":"Ingredient 1 note"},"default":{"ar":"أوراق خضراء طرية","en":"Tender green leaves"}},
    {"id":"photo1","type":"image_picker","label":{"ar":"صورة كرنب أجعد","en":"Kale photo"}},
    {"id":"name1","type":"text","label":{"ar":"اسم المكوّن ٢","en":"Ingredient 2 name"},"default":{"ar":"كرنب أجعد","en":"Kale"}},
    {"id":"note1","type":"text","label":{"ar":"وصف المكوّن ٢","en":"Ingredient 2 note"},"default":{"ar":"أوراق مجعّدة داكنة","en":"Dark, ruffled leaves"}},
    {"id":"photo2","type":"image_picker","label":{"ar":"صورة تفاح أخضر","en":"Green apple photo"}},
    {"id":"name2","type":"text","label":{"ar":"اسم المكوّن ٣","en":"Ingredient 3 name"},"default":{"ar":"تفاح أخضر","en":"Green apple"}},
    {"id":"note2","type":"text","label":{"ar":"وصف المكوّن ٣","en":"Ingredient 3 note"},"default":{"ar":"نكهة مائلة للحموضة","en":"A tart fruit note"}},
    {"id":"photo3","type":"image_picker","label":{"ar":"صورة زنجبيل","en":"Ginger photo"}},
    {"id":"name3","type":"text","label":{"ar":"اسم المكوّن ٤","en":"Ingredient 4 name"},"default":{"ar":"زنجبيل","en":"Ginger"}},
    {"id":"note3","type":"text","label":{"ar":"وصف المكوّن ٤","en":"Ingredient 4 note"},"default":{"ar":"لمسة حارّة خفيفة","en":"A little warmth"}},
    {"id":"photo4","type":"image_picker","label":{"ar":"صورة نعناع","en":"Mint photo"}},
    {"id":"name4","type":"text","label":{"ar":"اسم المكوّن ٥","en":"Ingredient 5 name"},"default":{"ar":"نعناع","en":"Mint"}},
    {"id":"note4","type":"text","label":{"ar":"وصف المكوّن ٥","en":"Ingredient 5 note"},"default":{"ar":"رائحة عطرية منعشة","en":"A cool herbal note"}},
    {"id":"photo5","type":"image_picker","label":{"ar":"صورة بذور الشيا","en":"Chia photo"}},
    {"id":"name5","type":"text","label":{"ar":"اسم المكوّن ٦","en":"Ingredient 6 name"},"default":{"ar":"بذور الشيا","en":"Chia"}},
    {"id":"note5","type":"text","label":{"ar":"وصف المكوّن ٦","en":"Ingredient 6 note"},"default":{"ar":"بذور صغيرة منقّطة","en":"Tiny speckled seeds"}}
  ]
}
{% endschema %}`;
