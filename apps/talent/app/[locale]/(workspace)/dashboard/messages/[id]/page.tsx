import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getTalentChat } from "@workspace/lib/freelancers/server";
import { Thread } from "@/components/chat/thread.client";
import { requireMember } from "@/lib/auth/session.server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("chat");
  return { title: t("title") };
}

type Props = { params: Promise<{ id: string }> };

export default function ChatPage({ params }: Props) {
  return (
    <Suspense fallback={<div aria-hidden className="h-[64px] border-b border-(--s-line) bg-(--s-surface)" />}>
      <ChatData params={params} />
    </Suspense>
  );
}

async function ChatData({ params }: Props) {
  const [{ userId }, { id }] = await Promise.all([requireMember(), params]);
  const chat = await getTalentChat(userId, id);
  if (!chat) notFound();
  return <Thread key={id} first={chat} />;
}
