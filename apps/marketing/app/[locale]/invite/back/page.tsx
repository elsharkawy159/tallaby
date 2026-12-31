import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { InviteFrame } from "@/components/marketing/invite/invite-frame";
import { BackToInvite } from "@/components/marketing/invite/back-to-invite.client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("invite"))("title") };
}

/** Google brings them here (F-202d): the token of their invite waited in the tab, and never travelled. */
export default function InviteBackPage() {
  return (
    <InviteFrame>
      <BackToInvite />
    </InviteFrame>
  );
}
