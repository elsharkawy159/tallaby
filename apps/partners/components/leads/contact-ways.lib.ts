import { Mail, Phone } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";

/** The three ways to reach somebody, in the order they are offered. The words are in `team.leads.contact`, the addresses in `contactLinks`. */
export const CONTACT_WAYS = [
  { kind: "whatsapp", icon: WhatsAppIcon, label: "whatsapp", to: "whatsappFor" },
  { kind: "call", icon: Phone, label: "call", to: "callFor" },
  { kind: "email", icon: Mail, label: "email", to: "emailFor" },
] as const;
