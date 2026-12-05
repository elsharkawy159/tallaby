import { styles } from "./styles";

export const TRAITS = `{% assign s = section.settings %}
<div class="strip" dir="{{ shop.dir }}"><div class="track">
  <div class="run"><span>{{ s.trait1 }}</span>
      <span>{{ s.trait2 }}</span>
      <span>{{ s.trait3 }}</span>
      <span>{{ s.trait4 }}</span>
      <span>{{ s.trait5 }}</span>
      <span>{{ s.trait6 }}</span></div>
  <div class="run duplicate" aria-hidden="true"><span>{{ s.trait1 }}</span>
      <span>{{ s.trait2 }}</span>
      <span>{{ s.trait3 }}</span>
      <span>{{ s.trait4 }}</span>
      <span>{{ s.trait5 }}</span>
      <span>{{ s.trait6 }}</span></div>
</div></div>

{% stylesheet %}
${styles}
.strip { background: var(--sf-ink); color: var(--sf-paper); overflow: hidden; padding-block: 13px; }
.track { display: flex; inline-size: max-content; }
.run { display: flex; min-inline-size: 100vw; justify-content: space-around; gap: 16px; padding-inline-end: 16px; }
.run span { display: block; border: 1px solid currentColor; padding: 5px 22px; border-radius: 24px; white-space: nowrap; }
@media (prefers-reduced-motion: no-preference) {
  .track { animation: slide 36s linear infinite; }
  .strip[dir=rtl] .track { animation-name: mirror; }
}
@keyframes slide { to { transform: translateX(-50%); } }
@keyframes mirror { to { transform: translateX(50%); } }
@media (prefers-reduced-motion: reduce) {
  .track { inline-size: auto; } .run { flex-wrap: wrap; justify-content: center; padding-inline: 16px; gap: 6px; } .duplicate { display: none; }
}
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"خصائص المشروب","en":"Drink traits"},
  "settings": [
    {"id":"trait1","type":"text","label":{"ar":"الخاصية ١","en":"Trait 1"},"default":{"ar":"مسحوق ناعم","en":"Finely ground"}},
    {"id":"trait2","type":"text","label":{"ar":"الخاصية ٢","en":"Trait 2"},"default":{"ar":"تفاح أخضر","en":"Green apple"}},
    {"id":"trait3","type":"text","label":{"ar":"الخاصية ٣","en":"Trait 3"},"default":{"ar":"يُخلط بالماء","en":"Mix with water"}},
    {"id":"trait4","type":"text","label":{"ar":"الخاصية ٤","en":"Trait 4"},"default":{"ar":"لمسة نعناع","en":"A hint of mint"}},
    {"id":"trait5","type":"text","label":{"ar":"الخاصية ٥","en":"Trait 5"},"default":{"ar":"يُقدّم بارداً","en":"Serve over ice"}},
    {"id":"trait6","type":"text","label":{"ar":"الخاصية ٦","en":"Trait 6"},"default":{"ar":"عبوة قابلة للإغلاق","en":"Resealable pouch"}}
  ]
}
{% endschema %}`;
