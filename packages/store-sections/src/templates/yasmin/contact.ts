import { paperStyles } from "./paper";

export const CONTACT = `{% assign s = section.settings %}
<div class="sheet"><span class="rule"></span><h1>{{ s.title }}</h1><p>{{ s.line }}</p>
  {% if shop.email %}<a href="{{ shop.email_url }}">{{ shop.email }}</a>{% endif %}
  {% if shop.phone %}<a href="{{ shop.phone_url }}"><bdi dir="ltr">{{ shop.phone }}</bdi></a>{% endif %}
  {% if shop.whatsapp_url %}<a href="{{ shop.whatsapp_url }}">{{ s.chat }}</a>{% endif %}
  {% if shop.address %}<span>{{ shop.address }}</span>{% endif %}
  {% for account in shop.social %}<a href="{{ account.url }}">{{ account.name }}</a>{% endfor %}
  <aside><h2>{{ s.guide }}</h2><a href="{{ s.link }}">{{ s.button }}</a></aside>
</div>

{% stylesheet %}
${paperStyles}
.sheet { max-width: 940px; }
p { margin-block: 20px; max-width: 50ch; }
a { display: flex; align-items: center; min-height: 44px; text-decoration: underline; text-underline-offset: 5px; }
aside { margin-block-start: 42px; background: var(--sf-shelf); border-inline-start: 4px solid var(--sf-sun); padding: clamp(18px, 4vw, 48px); }
aside h2 { font-size: clamp(28px, 3vw, 40px); }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"التواصل","en":"Contact"},
  "settings": [
    {"id":"title","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"line","type":"text","label":{"ar":"النص التمهيدي","en":"Introduction"},"default":{"ar":"للسؤال عن منتج، اكتب اسمه واللون المطلوب.","en":"Asking about a product? Include its name and the colour you want."}},
    {"id":"chat","type":"text","label":{"ar":"رابط المحادثة","en":"Chat link label"},"default":{"ar":"محادثة عبر واتساب","en":"Chat on WhatsApp"}},
    {"id":"guide","type":"text","label":{"ar":"عنوان الدليل","en":"Guide heading"},"default":{"ar":"أسئلة عن الزهور؟","en":"Questions about flowers?"}},
    {"id":"button","type":"text","label":{"ar":"نص الرابط","en":"Link text"},"default":{"ar":"الأسئلة الشائعة","en":"Read the FAQ"}},
    {"id":"link","type":"url","label":{"ar":"رابط الدليل","en":"Guide link"},"default":"/faq"}
  ]
}
{% endschema %}`;
