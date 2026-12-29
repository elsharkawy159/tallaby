import { styles } from "./styles";

export const CONTACT = `{% assign s = section.settings %}
<div class="contact"><div class="wrap"><h1>{{ s.heading }}</h1>
  <div class="info"><p>{{ s.line }}</p><div class="links">
    {% if shop.email %}<a class="link" href="{{ shop.email_url }}">{{ shop.email }}</a>{% endif %}
    {% if shop.phone %}<a class="link" href="{{ shop.phone_url }}"><bdi dir="ltr">{{ shop.phone }}</bdi></a>{% endif %}
    {% if shop.whatsapp_url %}<a class="link" href="{{ shop.whatsapp_url }}">{{ s.chat }}</a>{% endif %}
    {% if shop.address %}<span>{{ shop.address }}</span>{% endif %}
    {% for account in shop.social %}<a class="link" href="{{ account.url }}">{{ account.name }}</a>{% endfor %}
    <a class="link" href="{{ s.link }}">{{ s.faq }}</a>
  </div></div>
</div></div>

{% stylesheet %}
${styles}
.contact { background: var(--sf-ink); color: var(--sf-paper); }
.info { display: grid; gap: 16px; margin-block-start: 18px; align-items: start; }
.info p { max-inline-size: 38ch; font-size: clamp(17px, 1.4vw, 22px); }
.links { display: flex; flex-wrap: wrap; align-items: start; gap: 0 24px; }
.links a { overflow-wrap: anywhere; }
@media (min-width: 760px) { .info { grid-template-columns: 1fr 1fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"التواصل","en":"Contact"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"line","type":"text","label":{"ar":"النص","en":"Introduction"},"default":{"ar":"للاستفسار عن قطعة، اذكر اسمها والمقاس المطلوب في رسالتك.","en":"For a question about an item, include its name and size in your message."}},
    {"id":"chat","type":"text","label":{"ar":"رابط واتساب","en":"WhatsApp label"},"default":{"ar":"واتساب","en":"WhatsApp"}},
    {"id":"link","type":"url","label":{"ar":"رابط الأسئلة","en":"FAQ link"},"default":"/faq"},
    {"id":"faq","type":"text","label":{"ar":"نص رابط الأسئلة","en":"FAQ label"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}}
  ]
}
{% endschema %}`;
