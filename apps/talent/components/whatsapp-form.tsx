import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { Button } from "@/components/ui";

type Props = {
  about: "job" | "proposal";
  id: string;
  /** What WhatsApp opens with. The person can change it there. */
  message: string;
  label: string;
  size?: "wide" | "sm";
};

/** Opens a WhatsApp chat in a new tab. The number is never in the page: the server checks the person and answers with the address. */
export function WhatsappForm({ about, id, message, label, size = "wide" }: Props) {
  return (
    <form action="/api/contact" method="post" target="_blank" rel="noopener">
      <input type="hidden" name="about" value={about} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="message" value={message} />
      <Button type="submit" variant="outline" size={size}>
        <WhatsAppIcon aria-hidden />
        {label}
      </Button>
    </form>
  );
}
