import { Mail, Phone } from "lucide-react";
import { WhatsAppButton } from "@workspace/ui/components/contact-buttons";
import { buildMailtoUrl, buildTelUrl, toWhatsAppNumber } from "@workspace/ui/lib/contact";
import { CopyButton } from "@/components/admin-ui/copy-button.client";
import { contactLines, type AccountContact } from "./account-contact.lib";

/** How to reach an account: WhatsApp, call and email, each with copy. The support details come first. */
export function AccountContactRow({ contact, whatsAppText }: { contact: AccountContact; whatsAppText?: string | null }) {
  const { phones, emails } = contactLines(contact);
  const whatsApp = phones.find((phone) => toWhatsAppNumber(phone.value) !== null);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
      {whatsApp ? (
        <WhatsAppButton phone={whatsApp.value} text={whatsAppText ?? undefined} label="Contact on WhatsApp" />
      ) : (
        <span className="text-muted-foreground">No WhatsApp number</span>
      )}
      {phones.map((phone) => (
        <Line key={phone.value} icon={Phone} href={buildTelUrl(phone.value)} value={phone.value} owner={phone.owner} />
      ))}
      {emails.map((email) => (
        <Line key={email.value} icon={Mail} href={buildMailtoUrl(email.value)} value={email.value} owner={email.owner} />
      ))}
    </div>
  );
}

function Line({ icon: Icon, href, value, owner }: { icon: typeof Mail; href: string | null; value: string; owner: string | null }) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1">
      <Icon className="size-3.5 shrink-0 text-faint" aria-hidden />
      {owner && <span className="shrink-0 text-xs text-muted-foreground">{owner}</span>}
      {href ? (
        <a href={href} dir="ltr" className="truncate hover:underline">
          {value}
        </a>
      ) : (
        <span dir="ltr" className="truncate">{value}</span>
      )}
      <CopyButton value={value} className="-ms-0.5" />
    </span>
  );
}
