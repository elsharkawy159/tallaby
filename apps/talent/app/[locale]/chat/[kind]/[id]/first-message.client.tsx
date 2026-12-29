"use client";

import type { ChatAbout } from "@workspace/lib/freelancers";
import { Composer } from "@/components/chat/composer.client";
import { useRouter } from "@/i18n/navigation";

export function FirstMessage({ about }: { about: ChatAbout }) {
  const router = useRouter();
  return <Composer autoFocus to={{ about }} deal={false} onSent={(id) => router.replace(`/dashboard/messages/${id}`)} />;
}
