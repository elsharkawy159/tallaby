import { styles } from "./styles";

export const CONTACT = `{% assign s = section.settings %}
<div class="contact"><div class="wrap">
  <header class="head"><h1>{{ s.heading }}</h1></header>
  <div class="info"><p>{{ s.line }}</p><ul class="links">
    {% if shop.email %}<li><a class="link" href="{{ shop.email_url }}">{{ shop.email }}</a></li>{% endif %}
    {% if shop.phone %}<li><a class="link" href="{{ shop.phone_url }}"><bdi dir="ltr">{{ shop.phone }}</bdi></a></li>{% endif %}
    {% if shop.whatsapp_url %}<li><a class="link" href="{{ shop.whatsapp_url }}">{{ s.chat }}</a></li>{% endif %}
    {% if shop.address %}<li><span>{{ shop.address }}</span></li>{% endif %}
    {% for account in shop.social %}<li><a class="link" href="{{ account.url }}">{{ account.name }}</a></li>{% endfor %}
    <li><a class="link" href="{{ s.link }}">{{ s.faq }}</a></li>
  </ul></div>
</div></div>

{% stylesheet %}
${styles}
.contact { background: var(--sf-shelf); }
.info { display: grid; gap: 16px 48px; margin-block-start: clamp(20px, 2.4vw, 36px); align-items: start; }
.info p { max-inline-size: 40ch; font-size: clamp(17px, 1.4vw, 22px); }
.links { display: grid; margin: 0; padding: 0; list-style: none; }
.links li { border-block-end: 1px solid var(--sf-line); }
.links a { overflow-wrap: anywhere; }
@media (min-width: 760px) { .info { grid-template-columns: 1fr 1fr; } }
{% endstylesheet %}

{% schema %}
{
  "name": {"ar":"التواصل","en":"Contact"},
  "settings": [
    {"id":"heading","type":"text","label":{"ar":"العنوان","en":"Heading"},"default":{"ar":"تواصل معنا","en":"Contact us"}},
    {"id":"line","type":"text","label":{"ar":"النص","en":"Introduction"},"default":{"ar":"للاستفسار عن قطعة، اذكر اسمها والمقاس واللون في رسالتك.","en":"For a question about an item, include its name, size and colour in your message."}},
    {"id":"chat","type":"text","label":{"ar":"رابط واتساب","en":"WhatsApp label"},"default":{"ar":"واتساب","en":"WhatsApp"}},
    {"id":"link","type":"url","label":{"ar":"رابط الأسئلة","en":"FAQ link"},"default":"/faq"},
    {"id":"faq","type":"text","label":{"ar":"نص رابط الأسئلة","en":"FAQ label"},"default":{"ar":"الأسئلة الشائعة","en":"Frequently asked questions"}}
  ]
}
{% endschema %}`;
