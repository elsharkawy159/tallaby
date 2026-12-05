import { styles } from "./styles";

export const COMPARE = `{% assign s = section.settings %}
<div class="wrap"><h2>{{ s.heading }}</h2><div class="scroll"><table>
  <thead><tr><th scope="col">{{ s.cell0 }}</th><th scope="col">{{ s.cell1 }}</th><th scope="col">{{ s.cell2 }}</th><th scope="col">{{ s.cell3 }}</th></tr></thead>
  <tbody><tr><th scope="row">{{ s.cell4 }}</th><td>{{ s.cell5 }}</td><td>{{ s.cell6 }}</td><td>{{ s.cell7 }}</td></tr>
    <tr><th scope="row">{{ s.cell8 }}</th><td>{{ s.cell9 }}</td><td>{{ s.cell10 }}</td><td>{{ s.cell11 }}</td></tr>
    <tr><th scope="row">{{ s.cell12 }}</th><td>{{ s.cell13 }}</td><td>{{ s.cell14 }}</td><td>{{ s.cell15 }}</td></tr></tbody>
</table></div></div>

{% stylesheet %}
${styles}
.wrap { padding-block-start: 0; }
.scroll { overflow-x: auto; margin-block-start: 24px; }
table { border-collapse: collapse; table-layout: fixed; width: 100%; }
th, td { width: 25%; padding: 14px 5px; text-align: start; vertical-align: top; overflow-wrap: anywhere; border-block-end: 1px solid var(--sf-line); }
thead th { color: var(--sf-paper); background: var(--sf-ink); }
tbody td:nth-child(2) { background: var(--sf-shelf); font-weight: 700; }
@media (min-width: 760px) { th, td { padding: 20px; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"مقارنة طرق التحضير","en":"Preparation comparison"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"كيف تفضّل تحضير مشروبك؟","en":"How do you like to mix?"}},
    {"id":"cell0","type":"text","label":{"ar":"عنوان عمود الصفوف","en":"Row labels heading"},"default":{"ar":"طريقة التحضير","en":"Method"}},
    {"id":"cell1","type":"text","label":{"ar":"العمود ١","en":"Column 1"},"default":{"ar":"مسحوق الخضراوات","en":"Greens powder"}},
    {"id":"cell2","type":"text","label":{"ar":"العمود ٢","en":"Column 2"},"default":{"ar":"عصير طازج","en":"Fresh juice"}},
    {"id":"cell3","type":"text","label":{"ar":"العمود ٣","en":"Column 3"},"default":{"ar":"مشروب جاهز","en":"Bottled drink"}},
    {"id":"cell4","type":"text","label":{"ar":"عنوان الصف ١","en":"Row 1 label"},"default":{"ar":"قبل التقديم","en":"First step"}},
    {"id":"cell5","type":"text","label":{"ar":"الصف ١، العمود ١","en":"Row 1, column 1"},"default":{"ar":"أضف الماء","en":"Add water"}},
    {"id":"cell6","type":"text","label":{"ar":"الصف ١، العمود ٢","en":"Row 1, column 2"},"default":{"ar":"اعصر الفاكهة","en":"Juice fruit"}},
    {"id":"cell7","type":"text","label":{"ar":"الصف ١، العمود ٣","en":"Row 1, column 3"},"default":{"ar":"افتح الزجاجة","en":"Open bottle"}},
    {"id":"cell8","type":"text","label":{"ar":"عنوان الصف ٢","en":"Row 2 label"},"default":{"ar":"الأداة","en":"Tool"}},
    {"id":"cell9","type":"text","label":{"ar":"الصف ٢، العمود ١","en":"Row 2, column 1"},"default":{"ar":"ملعقة","en":"Spoon"}},
    {"id":"cell10","type":"text","label":{"ar":"الصف ٢، العمود ٢","en":"Row 2, column 2"},"default":{"ar":"عصّارة","en":"Juicer"}},
    {"id":"cell11","type":"text","label":{"ar":"الصف ٢، العمود ٣","en":"Row 2, column 3"},"default":{"ar":"لا يلزم","en":"None"}},
    {"id":"cell12","type":"text","label":{"ar":"عنوان الصف ٣","en":"Row 3 label"},"default":{"ar":"القوام","en":"Texture"}},
    {"id":"cell13","type":"text","label":{"ar":"الصف ٣، العمود ١","en":"Row 3, column 1"},"default":{"ar":"حسب الماء","en":"Adjust with water"}},
    {"id":"cell14","type":"text","label":{"ar":"الصف ٣، العمود ٢","en":"Row 3, column 2"},"default":{"ar":"حسب الفاكهة","en":"Varies by fruit"}},
    {"id":"cell15","type":"text","label":{"ar":"الصف ٣، العمود ٣","en":"Row 3, column 3"},"default":{"ar":"جاهز للشرب","en":"Ready to pour"}}
  ]
}
{% endschema %}`;
