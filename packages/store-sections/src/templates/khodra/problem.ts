import { styles } from "./styles";

export const PROBLEM = `{% assign s = section.settings %}
<div class="wrap problem"><h2>{{ s.heading }}</h2></div>

{% stylesheet %}
${styles}
.problem { text-align: center; padding-block-end: 0; }
.problem h2 { max-inline-size: 24ch; margin-inline: auto; }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"فكرة المشروب","en":"The idea"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تريد مشروباً أخضر من دون تقطيع أو خلاط؟","en":"Want a green drink without the chopping?"}}
  ]
}
{% endschema %}`;
