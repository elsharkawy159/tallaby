import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Loader2 } from "lucide-react";
import { InviteFrame } from "@/components/marketing/invite/invite-frame";
import { viewInvite } from "@/lib/invites/open-invite.server";
import { InvitePanel } from "./invite.client";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("invite"))("title") };
}

/** The button in an invite email (F-202d). Opening it makes nothing: mail programs open links by themselves. */
export default function InvitePage({ params }: Props) {
  return (
    <InviteFrame>
      <Suspense fallback={<Loader2 className="mx-auto my-10 size-7 animate-spin text-ink-brand" aria-hidden />}>
        <Invite params={params} />
      </Suspense>
    </InviteFrame>
  );
}

async function Invite({ params }: Props) {
  // Next.js prepares a page ahead for an address it has seen. This one is only looked up for a real visit, and never kept.
  await connection();
  return <InvitePanel view={await viewInvite((await params).token)} />;
}
