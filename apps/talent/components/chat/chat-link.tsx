import { MessageCircle } from "lucide-react";
import type { ChatAbout } from "@workspace/lib/freelancers";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";

/** Opens the conversation with the other person, or the page for a first message. Someone signed out signs in first and comes back to it. */
export function ChatLink({ about, children, ...button }: { about: ChatAbout; children: React.ReactNode } & Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <Button asChild {...button}>
      <Link href={`/chat/${about.kind}/${about.id}`} rel="nofollow" prefetch={false}>
        <MessageCircle aria-hidden />
        {children}
      </Link>
    </Button>
  );
}
